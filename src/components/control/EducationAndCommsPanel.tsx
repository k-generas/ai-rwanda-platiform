import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  EventAgendaItem,
  EventPhotoItem,
  EventSpeakerItem,
  ProgrammeRecord,
  ProjectSubmission,
  RubricCriterionWeight,
  SupportTicket
} from '../../types';
import { COURSES, WORKSHOP_EVENTS } from '../../data/curriculum';
import { evaluateCertificateEligibility, parseRubricCriteria } from '../../lib/domain';
import {
  isProtectedUploadUrl,
  openProtectedFile,
  uploadPlatformFile
} from '../../lib/uploads';
import {
  batchCreateAndDispatchNotifications,
  formatDispatchSummary,
  type NotificationRecipientInput
} from '../../lib/notifications';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

interface EducationAndCommsPanelProps {
  section: 'programmes' | 'reviews' | 'certificates' | 'communication' | 'support';
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
}

export function EducationAndCommsPanel({
  section,
  user,
  data,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic
}: EducationAndCommsPanelProps) {
  const {
    users,
    courses,
    programmes,
    cohorts,
    rubrics,
    enrollments,
    quizAttempts,
    submissions,
    certificates,
    eventRegistrations,
    inquiries,
    announcements,
    emailTemplates,
    supportTickets,
    ticketMessages,
    settings,
    integrations,
    pagination,
    onLoadMore
  } = data;

  const catalog = courses.length > 0 ? courses : COURSES;

  // Programmes CRUD state
  const [editingProgId, setEditingProgId] = useState<string | null>(null);
  const [progType, setProgType] = useState<ProgrammeRecord['type']>('workshop');
  const [progTitleEn, setProgTitleEn] = useState('');
  const [progTitleRw, setProgTitleRw] = useState('');
  const [progDescEn, setProgDescEn] = useState('');
  const [progDescRw, setProgDescRw] = useState('');
  const [progDateLabel, setProgDateLabel] = useState('June 2026');
  const [progTimeLabel, setProgTimeLabel] = useState('18:00 – 19:30 CAT');
  const [progTimezone, setProgTimezone] = useState('Africa/Kigali (CAT)');
  const [progFormat, setProgFormat] = useState<ProgrammeRecord['format']>('hybrid');
  const [progLocEn, setProgLocEn] = useState('Kigali Innovation Hub & Online');
  const [progLocRw, setProgLocRw] = useState('Kigali & Kuri Interineti');
  const [progLangLabel, setProgLangLabel] = useState('English & Kinyarwanda');
  const [progMeetingUrl, setProgMeetingUrl] = useState('');
  const [progCapacity, setProgCapacity] = useState(100);
  const [progPriceRwf, setProgPriceRwf] = useState(0);
  const [progEligibilityEn, setProgEligibilityEn] = useState('');
  const [progSpeaker, setProgSpeaker] = useState('AI Education Rwanda Instructors');
  const [progStatus, setProgStatus] = useState<ProgrammeRecord['status']>('registration_open');
  const [progFeatured, setProgFeatured] = useState(false);
  const [progCoverUrl, setProgCoverUrl] = useState('');
  const [progAttendeeLabel, setProgAttendeeLabel] = useState('');
  const [progRecordingUrl, setProgRecordingUrl] = useState('');
  const [progSlidesUrl, setProgSlidesUrl] = useState('');
  const [progSlidesLabel, setProgSlidesLabel] = useState('');
  const [progRecapEn, setProgRecapEn] = useState('');
  const [progRecapRw, setProgRecapRw] = useState('');
  const [progHighlightsEn, setProgHighlightsEn] = useState('');
  const [progHighlightsRw, setProgHighlightsRw] = useState('');
  const [progGalleryPhotos, setProgGalleryPhotos] = useState<EventPhotoItem[]>([]);
  const [progGalleryDraftUrl, setProgGalleryDraftUrl] = useState('');
  const [progGalleryDraftCap, setProgGalleryDraftCap] = useState('');
  const [progRelatedCourseId, setProgRelatedCourseId] = useState('');
  const [progSpeakers, setProgSpeakers] = useState<EventSpeakerItem[]>([]);
  const [progAgenda, setProgAgenda] = useState<EventAgendaItem[]>([]);
  const [progAgendaSidePhoto, setProgAgendaSidePhoto] = useState('');
  const [progPromoVideoUrl, setProgPromoVideoUrl] = useState('');
  const [progPromoVideoTitle, setProgPromoVideoTitle] = useState('');
  const [progPromoVideoCaption, setProgPromoVideoCaption] = useState('');
  const [progPromoTranscript, setProgPromoTranscript] = useState('');
  const [progUploadingField, setProgUploadingField] = useState<
    'cover' | 'gallery' | 'slides' | 'agenda_photo' | 'speaker_photo' | null
  >(null);
  const [progUploadError, setProgUploadError] = useState<string | null>(null);
  const [progBusy, setProgBusy] = useState(false);
  const [progMsg, setProgMsg] = useState<string | null>(null);
  const [notifyProgId, setNotifyProgId] = useState<string | null>(null);
  const [progAlertTitle, setProgAlertTitle] = useState('');
  const [progAlertMsg, setProgAlertMsg] = useState('');
  const [progSendEmail, setProgSendEmail] = useState(true);
  const [progSendSms, setProgSendSms] = useState(true);

  // Project review & persisted rubric weights
  const [rubricCourseId, setRubricCourseId] = useState(catalog[0]?.id ?? 'challenge-28');
  const [reviewScores, setReviewScores] = useState<Record<string, number>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [expandedRubricSubId, setExpandedRubricSubId] = useState<string | null>(null);
  const [subCriterionScores, setSubCriterionScores] = useState<
    Record<string, Record<string, number>>
  >({});
  const [rubricWeights, setRubricWeights] = useState({
    problem: 20,
    approach: 20,
    implementation: 25,
    testing: 20,
    docs: 15
  });
  const [rubricPassThreshold, setRubricPassThreshold] = useState(70);
  const [rubricBusy, setRubricBusy] = useState(false);
  const [rubricMsg, setRubricMsg] = useState<string | null>(null);

  useEffect(() => {
    const found = rubrics.find((r) => r.courseId === rubricCourseId);
    if (found) {
      setRubricWeights({
        problem: found.problemWeight,
        approach: found.approachWeight,
        implementation: found.implementationWeight,
        testing: found.testingWeight,
        docs: found.docsWeight
      });
      setRubricPassThreshold(found.passThreshold);
    }
  }, [rubrics, rubricCourseId]);

  // Certificate issuer state
  const [certLearnerName, setCertLearnerName] = useState('');
  const [certUserId, setCertUserId] = useState('');
  const [certCourseId, setCertCourseId] = useState(catalog[0]?.id ?? 'challenge-28');
  const [certScore, setCertScore] = useState(85);
  const [certSaving, setCertSaving] = useState(false);
  const [certMsg, setCertMsg] = useState<string | null>(null);

  // Announcement, direct notification & email template state
  const [annTitleEn, setAnnTitleEn] = useState('');
  const [annTitleRw, setAnnTitleRw] = useState('');
  const [annBodyEn, setAnnBodyEn] = useState('');
  const [annBodyRw, setAnnBodyRw] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'learners' | 'staff'>('all');
  const [annBusy, setAnnBusy] = useState(false);
  const [annMsg, setAnnMsg] = useState<string | null>(null);

  const [notifUserId, setNotifUserId] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifCat, setNotifCat] = useState<
    | 'enrollment'
    | 'course'
    | 'payment'
    | 'assessment'
    | 'certificate'
    | 'cohort'
    | 'programme'
    | 'support'
    | 'system'
  >('system');
  const [notifSendEmail, setNotifSendEmail] = useState(true);
  const [notifSendSms, setNotifSendSms] = useState(true);
  const [notifBusy, setNotifBusy] = useState(false);

  const [castTarget, setCastTarget] = useState<
    'all_learners' | 'course_enrollees' | 'cohort_group' | 'programme_registrants'
  >('course_enrollees');
  const [castCourseId, setCastCourseId] = useState(catalog[0]?.id ?? 'challenge-28');
  const [castCohortId, setCastCohortId] = useState('');
  const [castProgId, setCastProgId] = useState('');
  const [castCat, setCastCat] = useState<'course' | 'cohort' | 'programme' | 'system'>('cohort');
  const [castTitle, setCastTitle] = useState('');
  const [castBody, setCastBody] = useState('');
  const [castSendEmail, setCastSendEmail] = useState(true);
  const [castSendSms, setCastSendSms] = useState(true);
  const [castBusy, setCastBusy] = useState(false);
  const [castMsg, setCastMsg] = useState<string | null>(null);

  const [tplKey, setTplKey] = useState('enrollment_confirmed');
  const [tplName, setTplName] = useState('Enrollment Confirmed');
  const [tplSubjectEn, setTplSubjectEn] = useState('Welcome to AI Education Rwanda');
  const [tplSubjectRw, setTplSubjectRw] = useState('Murakaza neza muri AI Education Rwanda');
  const [tplBodyEn, setTplBodyEn] = useState(
    'Hello {{name}}, your course access for {{course}} is now active. Visit your Learner Portal to begin Day 1.'
  );
  const [tplBodyRw, setTplBodyRw] = useState(
    'Muraho {{name}}, amasomo yawe ya {{course}} arafunguye. Injira mu rubuga utangire Umunsi wa 1.'
  );
  const [tplBusy, setTplBusy] = useState(false);
  const [tplMsg, setTplMsg] = useState<string | null>(null);

  // Support ticket resolution & conversation thread state
  const [ticketFilter, setTicketFilter] = useState<
    'all' | 'open' | 'in_progress' | 'resolved' | 'closed'
  >('all');
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  const handleGradeSubmission = async (
    sub: ProjectSubmission,
    nextStatus: 'approved' | 'needs_revision'
  ) => {
    const score = reviewScores[sub.id] ?? sub.score ?? 85;
    const feedback =
      reviewNotes[sub.id] ??
      sub.reviewerFeedback ??
      (nextStatus === 'approved'
        ? 'Clear problem framing, practical workflow, and proper human oversight.'
        : 'Please add explicit verification steps and resubmit.');
    const critMap = subCriterionScores[sub.id];
    let serializedCriteria: string | undefined;
    if (critMap && Object.keys(critMap).length > 0) {
      serializedCriteria = JSON.stringify(critMap).slice(0, 3900);
    } else if (sub.criterionScoresJson) {
      serializedCriteria = sub.criterionScoresJson;
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'projectSubmissions', sub.id), {
        status: nextStatus,
        score,
        ...(serializedCriteria ? { criterionScoresJson: serializedCriteria } : {}),
        reviewerFeedback: feedback,
        assignedReviewerUid: user.uid,
        updatedAt: serverTimestamp()
      });
      const notifId = `ntf_${Date.now()}`;
      const reviewTitle = `Project Reviewed: ${sub.title}`;
      const reviewMessage = `Status: ${nextStatus.replace('_', ' ')} (${score}/100). Feedback: ${feedback}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: sub.userId,
        title: reviewTitle,
        message: reviewMessage,
        category: 'assessment',
        isRead: false,
        createdAt: serverTimestamp()
      });
      await batch.commit();

      const profile = users.find((u) => u.uid === sub.userId);
      void batchCreateAndDispatchNotifications({
        authUser: user,
        recipients: [
          {
            uid: sub.userId,
            email: profile?.email || sub.userEmail,
            phone: profile?.phoneNumber,
            name: profile?.displayName || sub.userName,
            notifyEmail: profile?.notifyEmail !== false,
            notifySms: profile?.notifySms !== false
          }
        ],
        title: reviewTitle,
        message: reviewMessage,
        category: 'assessment',
        sendInApp: false,
        sendEmail: true,
        sendSms: true
      });

      await onWriteAudit({
        action: 'GRADE_PROJECT',
        targetCollection: 'projectSubmissions',
        targetId: sub.id,
        previousState: sub.status,
        newState: `${nextStatus} (${score}/100)`,
        summary: `Marked ${sub.title} as ${nextStatus} (${score}/100)`
      });
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `projectSubmissions/${sub.id}`);
    }
  };

  const handleSaveRubric = async () => {
    const totalWeight =
      rubricWeights.problem +
      rubricWeights.approach +
      rubricWeights.implementation +
      rubricWeights.testing +
      rubricWeights.docs;
    if (totalWeight !== 100) {
      setRubricMsg('Criteria weights must sum to exactly 100% before saving.');
      return;
    }
    setRubricBusy(true);
    setRubricMsg(null);
    const existingRubric = rubrics.find((r) => r.courseId === rubricCourseId);
    const targetDocId = existingRubric?.id || rubricCourseId;
    try {
      await setDoc(doc(db, 'rubrics', targetDocId), {
        id: targetDocId,
        courseId: rubricCourseId,
        problemWeight: rubricWeights.problem,
        approachWeight: rubricWeights.approach,
        implementationWeight: rubricWeights.implementation,
        testingWeight: rubricWeights.testing,
        docsWeight: rubricWeights.docs,
        passThreshold: rubricPassThreshold,
        ...(existingRubric?.criteriaJson ? { criteriaJson: existingRubric.criteriaJson } : {}),
        updatedBy: user.email || user.uid,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'SAVE_RUBRIC',
        targetCollection: 'rubrics',
        targetId: targetDocId,
        newState: `Pass >= ${rubricPassThreshold}%`,
        summary: `Saved project rubric weights for ${rubricCourseId}`
      });
      setRubricMsg(`Saved rubric weights for ${rubricCourseId}.`);
      await onRefreshData();
      onRefreshPublic();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rubrics/${targetDocId}`);
    } finally {
      setRubricBusy(false);
    }
  };

  const issueCertificateForLearner = async (params: {
    targetUid: string;
    learnerName: string;
    courseId: string;
    score: number;
  }) => {
    setCertSaving(true);
    setCertMsg(null);
    const certId = `RW-AI-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const courseObj = catalog.find((c) => c.id === params.courseId);
    const courseTitle = `Certificate of Completion — ${courseObj?.title.en || params.courseId}`;
    const issuerLabel =
      settings?.certificateOrgName || settings?.certificateSignatoryName || user.email || 'Admin';

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'certificates', certId), {
        id: certId,
        userId: params.targetUid,
        learnerName: params.learnerName.trim(),
        courseId: params.courseId,
        courseTitle,
        finalScore: Number(params.score),
        status: 'valid',
        issuedAt: serverTimestamp(),
        issuedBy: issuerLabel
      });

      const notifId = `ntf_${Date.now()}`;
      const certNotifTitle = 'Certificate of Completion Issued';
      const certNotifMsg = `Congratulations! Certificate ${certId} (Score ${params.score}%) is ready in your Learner Portal.`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: params.targetUid,
        title: certNotifTitle,
        message: certNotifMsg,
        category: 'certificate',
        isRead: false,
        createdAt: serverTimestamp()
      });

      await batch.commit();

      const profile = users.find((u) => u.uid === params.targetUid);
      if (profile?.email || profile?.phoneNumber) {
        void batchCreateAndDispatchNotifications({
          authUser: user,
          recipients: [
            {
              uid: params.targetUid,
              email: profile.email,
              phone: profile.phoneNumber,
              name: profile.displayName || params.learnerName,
              notifyEmail: profile.notifyEmail !== false,
              notifySms: profile.notifySms !== false
            }
          ],
          title: certNotifTitle,
          message: certNotifMsg,
          category: 'certificate',
          sendInApp: false,
          sendEmail: true,
          sendSms: true
        });
      }

      await onWriteAudit({
        action: 'ISSUE_CERTIFICATE',
        targetCollection: 'certificates',
        targetId: certId,
        newState: 'valid',
        summary: `Issued certificate ${certId} to ${params.learnerName}`
      });
      setCertMsg(`Issued certificate ${certId} to ${params.learnerName}.`);
      setCertLearnerName('');
      setCertUserId('');
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `certificates/${certId}`);
    } finally {
      setCertSaving(false);
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    await issueCertificateForLearner({
      targetUid: certUserId.trim() || user.uid,
      learnerName: certLearnerName,
      courseId: certCourseId,
      score: certScore
    });
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnBusy(true);
    setAnnMsg(null);
    const id = `ann_${Date.now()}`;
    try {
      await setDoc(doc(db, 'announcements', id), {
        id,
        titleEn: annTitleEn.trim(),
        titleRw: annTitleRw.trim() || annTitleEn.trim(),
        bodyEn: annBodyEn.trim(),
        bodyRw: annBodyRw.trim() || annBodyEn.trim(),
        audience: annAudience,
        isPublished: true,
        createdBy: user.email || user.uid,
        createdAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'PUBLISH_ANNOUNCEMENT',
        targetCollection: 'announcements',
        targetId: id,
        newState: `published (${annAudience})`,
        summary: `Published announcement: ${annTitleEn.trim()}`
      });
      setAnnTitleEn('');
      setAnnTitleRw('');
      setAnnBodyEn('');
      setAnnBodyRw('');
      setAnnMsg('Announcement published to platform.');
      await onRefreshData();
      onRefreshPublic();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setAnnBusy(false);
    }
  };

  const handleSendDirectNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifUserId) return;
    setNotifBusy(true);
    setAnnMsg(null);
    const recipient = users.find((u) => u.uid === notifUserId);
    try {
      const dispatchRes = await batchCreateAndDispatchNotifications({
        authUser: user,
        recipients: [
          {
            uid: notifUserId,
            email: recipient?.email,
            phone: recipient?.phoneNumber,
            name: recipient?.displayName,
            notifyEmail: recipient?.notifyEmail !== false,
            notifySms: recipient?.notifySms !== false
          }
        ],
        title: notifTitle.trim(),
        message: notifBody.trim(),
        category: notifCat,
        sendInApp: true,
        sendEmail: notifSendEmail,
        sendSms: notifSendSms
      });
      setNotifTitle('');
      setNotifBody('');
      setAnnMsg(
        `Direct alert sent to ${recipient?.displayName || 'learner'}: ${formatDispatchSummary(dispatchRes)}`
      );
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `notifications/${notifUserId}`);
    } finally {
      setNotifBusy(false);
    }
  };

  const handleSendActivityBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!castTitle.trim() || !castBody.trim()) return;
    setCastBusy(true);
    setCastMsg(null);

    try {
      const byUid = new Map<string, NotificationRecipientInput>();
      const addRecipient = (rec: NotificationRecipientInput, fallbackKey: string) => {
        const key = rec.uid || rec.email || fallbackKey;
        if (!byUid.has(key)) {
          byUid.set(key, rec);
        }
      };

      if (castTarget === 'all_learners') {
        users.forEach((u) => {
          addRecipient(
            {
              uid: u.uid,
              email: u.email,
              phone: u.phoneNumber,
              name: u.displayName,
              notifyEmail: u.notifyEmail !== false,
              notifySms: u.notifySms !== false
            },
            u.uid
          );
        });
      } else if (castTarget === 'course_enrollees') {
        const enrolledUids = new Set(
          enrollments
            .filter((enr) => enr.courseId === castCourseId && enr.status === 'active')
            .map((enr) => enr.userId)
        );
        users
          .filter((u) => enrolledUids.has(u.uid))
          .forEach((u) => {
            addRecipient(
              {
                uid: u.uid,
                email: u.email,
                phone: u.phoneNumber,
                name: u.displayName,
                notifyEmail: u.notifyEmail !== false,
                notifySms: u.notifySms !== false
              },
              u.uid
            );
          });
      } else if (castTarget === 'cohort_group') {
        const targetCohortId = castCohortId || cohorts[0]?.id || '';
        const enrolledUids = new Set(
          enrollments
            .filter((enr) => enr.cohortId === targetCohortId && enr.status === 'active')
            .map((enr) => enr.userId)
        );
        users
          .filter((u) => enrolledUids.has(u.uid))
          .forEach((u) => {
            addRecipient(
              {
                uid: u.uid,
                email: u.email,
                phone: u.phoneNumber,
                name: u.displayName,
                notifyEmail: u.notifyEmail !== false,
                notifySms: u.notifySms !== false
              },
              u.uid
            );
          });
      } else if (castTarget === 'programme_registrants') {
        const targetProgId = castProgId || programmes[0]?.id || '';
        eventRegistrations
          .filter((r) => r.eventId === targetProgId && r.status === 'registered')
          .forEach((r) => {
            const matchedUser =
              users.find((u) => u.uid === r.userId) ||
              users.find((u) => u.email.toLowerCase() === r.attendeeEmail.toLowerCase());
            addRecipient(
              {
                uid: matchedUser?.uid || r.userId,
                email: matchedUser?.email || r.attendeeEmail,
                phone: matchedUser?.phoneNumber,
                name: matchedUser?.displayName || r.attendeeName,
                notifyEmail: matchedUser?.notifyEmail !== false,
                notifySms: matchedUser?.notifySms !== false
              },
              r.id
            );
          });
      }

      const recipients = Array.from(byUid.values());
      if (recipients.length === 0) {
        setCastMsg('No active recipients found for the selected target group.');
        return;
      }

      const dispatchRes = await batchCreateAndDispatchNotifications({
        authUser: user,
        recipients,
        title: castTitle.trim(),
        message: castBody.trim(),
        category: castCat,
        sendInApp: true,
        sendEmail: castSendEmail,
        sendSms: castSendSms
      });

      await onWriteAudit({
        action: 'SEND_ACTIVITY_BROADCAST',
        targetCollection: 'notifications',
        targetId: castTarget,
        newState: `${recipients.length} recipients (email=${dispatchRes.external?.emailSent || 0}, sms=${dispatchRes.external?.smsSent || 0})`,
        summary: `Sent activity alert "${castTitle.trim()}" to ${recipients.length} recipients`
      });

      setCastMsg(
        `Sent to ${recipients.length} recipients: ${formatDispatchSummary(dispatchRes)}`
      );
      setCastTitle('');
      setCastBody('');
      await onRefreshData();
    } finally {
      setCastBusy(false);
    }
  };

  const handleSaveEmailTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setTplBusy(true);
    setTplMsg(null);
    const id = tplKey.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    try {
      await setDoc(doc(db, 'emailTemplates', id), {
        id,
        templateKey: id,
        name: tplName.trim(),
        subjectEn: tplSubjectEn.trim(),
        subjectRw: tplSubjectRw.trim() || tplSubjectEn.trim(),
        bodyEn: tplBodyEn.trim(),
        bodyRw: tplBodyRw.trim() || tplBodyEn.trim(),
        updatedBy: user.email || user.uid,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'SAVE_EMAIL_TEMPLATE',
        targetCollection: 'emailTemplates',
        targetId: id,
        summary: `Updated transactional email template ${id}`
      });
      setTplMsg(`Saved email template "${id}".`);
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `emailTemplates/${id}`);
    } finally {
      setTplBusy(false);
    }
  };

  const handleUpdateTicket = async (
    ticket: SupportTicket,
    nextStatus: SupportTicket['status'],
    nextPriority?: SupportTicket['priority']
  ) => {
    const note = ticketNotes[ticket.id] ?? ticket.resolutionNote ?? '';
    try {
      await updateDoc(doc(db, 'supportTickets', ticket.id), {
        status: nextStatus,
        ...(nextPriority ? { priority: nextPriority } : {}),
        assignedToUid: user.uid,
        ...(note ? { resolutionNote: note } : {}),
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'UPDATE_SUPPORT_TICKET',
        targetCollection: 'supportTickets',
        targetId: ticket.id,
        previousState: ticket.status,
        newState: nextStatus,
        summary: `Updated support ticket "${ticket.subject}" to ${nextStatus}`
      });
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticket.id}`);
    }
  };

  const handleSendTicketReply = async (ticket: SupportTicket) => {
    const text = (ticketReplies[ticket.id] || '').trim();
    if (!text) return;
    setReplyBusyId(ticket.id);
    const msgId = `msg_${Date.now()}`;
    const notifId = `ntf_${Date.now()}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'ticketMessages', msgId), {
        id: msgId,
        ticketId: ticket.id,
        ticketOwnerUid: ticket.userId,
        senderUid: user.uid,
        senderName: user.displayName || user.email || 'Support Team',
        senderRole: 'staff',
        message: text,
        createdAt: serverTimestamp()
      });
      if (ticket.status === 'open') {
        batch.update(doc(db, 'supportTickets', ticket.id), {
          status: 'in_progress',
          assignedToUid: user.uid,
          updatedAt: serverTimestamp()
        });
      }
      const replyNotifTitle = `Reply on Support Ticket: ${ticket.subject}`;
      const replyNotifMsg = text.slice(0, 240);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: ticket.userId,
        title: replyNotifTitle,
        message: replyNotifMsg,
        category: 'support',
        isRead: false,
        createdAt: serverTimestamp()
      });
      await batch.commit();

      const profile = users.find((u) => u.uid === ticket.userId);
      void batchCreateAndDispatchNotifications({
        authUser: user,
        recipients: [
          {
            uid: ticket.userId,
            email: profile?.email || ticket.userEmail,
            phone: profile?.phoneNumber,
            name: profile?.displayName || ticket.userName,
            notifyEmail: profile?.notifyEmail !== false,
            notifySms: profile?.notifySms !== false
          }
        ],
        title: replyNotifTitle,
        message: replyNotifMsg,
        category: 'support',
        sendInApp: false,
        sendEmail: true,
        sendSms: true
      });

      setTicketReplies((prev) => ({ ...prev, [ticket.id]: '' }));
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `ticketMessages/${msgId}`);
    } finally {
      setReplyBusyId(null);
    }
  };

  // =========================================================================
  // SECTION: UPCOMING PROGRAMMES & EVENTS (FULL CRUD)
  // =========================================================================
  if (section === 'programmes') {
    const parseGalleryJson = (raw?: string): EventPhotoItem[] => {
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item): item is EventPhotoItem => Boolean(item && typeof item.url === 'string' && item.url.trim()))
          .slice(0, 20);
      } catch {
        return [];
      }
    };

    const parseSpeakersJson = (raw?: string): EventSpeakerItem[] => {
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item): item is EventSpeakerItem => Boolean(item && typeof item.name === 'string' && item.name.trim()))
          .slice(0, 12);
      } catch {
        return [];
      }
    };

    const parseAgendaJson = (raw?: string): EventAgendaItem[] => {
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item): item is EventAgendaItem => Boolean(item && typeof item.title === 'string' && item.title.trim()))
          .slice(0, 20);
      } catch {
        return [];
      }
    };

    const handleUploadSpeakerPhoto = async (index: number, file: File | undefined) => {
      if (!file) return;
      setProgUploadError(null);
      setProgUploadingField('speaker_photo');
      try {
        const uploaded = await uploadPlatformFile(file, 'course_media', user);
        setProgSpeakers((prev) =>
          prev.map((sp, i) => (i === index ? { ...sp, photoUrl: uploaded.url } : sp))
        );
      } catch (err) {
        setProgUploadError(err instanceof Error ? err.message : 'Speaker photo upload failed.');
      } finally {
        setProgUploadingField(null);
      }
    };

    const handleUploadAgendaPhoto = async (file: File | undefined) => {
      if (!file) return;
      setProgUploadError(null);
      setProgUploadingField('agenda_photo');
      try {
        const uploaded = await uploadPlatformFile(file, 'course_media', user);
        setProgAgendaSidePhoto(uploaded.url);
      } catch (err) {
        setProgUploadError(err instanceof Error ? err.message : 'Agenda photo upload failed.');
      } finally {
        setProgUploadingField(null);
      }
    };

    const resetProgrammeForm = () => {
      setEditingProgId(null);
      setProgTitleEn('');
      setProgTitleRw('');
      setProgDescEn('');
      setProgDescRw('');
      setProgMeetingUrl('');
      setProgEligibilityEn('');
      setProgCoverUrl('');
      setProgAttendeeLabel('');
      setProgRecordingUrl('');
      setProgSlidesUrl('');
      setProgSlidesLabel('');
      setProgRecapEn('');
      setProgRecapRw('');
      setProgHighlightsEn('');
      setProgHighlightsRw('');
      setProgGalleryPhotos([]);
      setProgGalleryDraftUrl('');
      setProgGalleryDraftCap('');
      setProgRelatedCourseId('');
      setProgSpeakers([]);
      setProgAgenda([]);
      setProgAgendaSidePhoto('');
      setProgPromoVideoUrl('');
      setProgPromoVideoTitle('');
      setProgPromoVideoCaption('');
      setProgPromoTranscript('');
      setProgUploadError(null);
    };

    const handleUploadCover = async (file: File | undefined) => {
      if (!file) return;
      setProgUploadError(null);
      setProgUploadingField('cover');
      try {
        const uploaded = await uploadPlatformFile(file, 'course_media', user);
        setProgCoverUrl(uploaded.url);
      } catch (err) {
        setProgUploadError(err instanceof Error ? err.message : 'Cover upload failed.');
      } finally {
        setProgUploadingField(null);
      }
    };

    const handleUploadGalleryFiles = async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setProgUploadError(null);
      setProgUploadingField('gallery');
      try {
        const remaining = Math.max(0, 20 - progGalleryPhotos.length);
        const batchFiles = Array.from(files).slice(0, remaining);
        const added: EventPhotoItem[] = [];
        for (const f of batchFiles) {
          const uploaded = await uploadPlatformFile(f, 'course_media', user);
          added.push({
            url: uploaded.url,
            captionEn: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120)
          });
        }
        if (added.length > 0) {
          setProgGalleryPhotos((prev) => [...prev, ...added].slice(0, 20));
        }
      } catch (err) {
        setProgUploadError(err instanceof Error ? err.message : 'Gallery upload failed.');
      } finally {
        setProgUploadingField(null);
      }
    };

    const handleUploadSlides = async (file: File | undefined) => {
      if (!file) return;
      setProgUploadError(null);
      setProgUploadingField('slides');
      try {
        const uploaded = await uploadPlatformFile(file, 'resource', user);
        setProgSlidesUrl(uploaded.url);
        if (!progSlidesLabel.trim()) {
          setProgSlidesLabel(uploaded.filename.slice(0, 120));
        }
      } catch (err) {
        setProgUploadError(err instanceof Error ? err.message : 'Slides upload failed.');
      } finally {
        setProgUploadingField(null);
      }
    };

    const handleImportDefaultWorkshops = async () => {
      setProgBusy(true);
      setProgMsg(null);
      try {
        const batch = writeBatch(db);
        WORKSHOP_EVENTS.forEach((ev) => {
          batch.set(doc(db, 'programmes', ev.id), {
            id: ev.id,
            slug: ev.id,
            type: 'workshop',
            titleEn: ev.title.en,
            titleRw: ev.title.rw,
            descriptionEn: ev.description.en,
            descriptionRw: ev.description.rw,
            dateLabel: ev.dateLabel,
            timeLabel: ev.timeLabel,
            timezone: 'Africa/Kigali (CAT)',
            format: ev.format,
            locationEn: ev.location.en,
            locationRw: ev.location.rw,
            languageLabel: ev.languageLabel,
            capacity: 150,
            priceRwf: 0,
            status: ev.status === 'past' ? 'completed' : 'registration_open',
            featured: Boolean(ev.featured),
            speaker: ev.speaker,
            ...(ev.coverImageUrl ? { coverImageUrl: ev.coverImageUrl } : {}),
            ...(ev.attendeeCountLabel ? { attendeeCountLabel: ev.attendeeCountLabel } : {}),
            ...(ev.recordingUrl ? { recordingUrl: ev.recordingUrl } : {}),
            ...(ev.slidesUrl ? { slidesUrl: ev.slidesUrl } : {}),
            ...(ev.slidesLabel ? { slidesLabel: ev.slidesLabel } : {}),
            ...(ev.recapSummary?.en ? { recapSummaryEn: ev.recapSummary.en } : {}),
            ...(ev.recapSummary?.rw ? { recapSummaryRw: ev.recapSummary.rw } : {}),
            ...(ev.highlightsEn?.length ? { highlightsEn: ev.highlightsEn.slice(0, 12) } : {}),
            ...(ev.highlightsRw?.length ? { highlightsRw: ev.highlightsRw.slice(0, 12) } : {}),
            ...(ev.galleryPhotos?.length
              ? { galleryPhotosJson: JSON.stringify(ev.galleryPhotos.slice(0, 20)).slice(0, 24000) }
              : {}),
            ...(ev.speakers?.length
              ? { speakersJson: JSON.stringify(ev.speakers.slice(0, 12)).slice(0, 16000) }
              : {}),
            ...(ev.agenda?.length
              ? { agendaJson: JSON.stringify(ev.agenda.slice(0, 20)).slice(0, 16000) }
              : {}),
            ...(ev.agendaSidePhotoUrl ? { agendaSidePhotoUrl: ev.agendaSidePhotoUrl } : {}),
            ...(ev.promoVideoUrl ? { promoVideoUrl: ev.promoVideoUrl } : {}),
            ...(ev.promoVideoTitle ? { promoVideoTitle: ev.promoVideoTitle } : {}),
            ...(ev.promoVideoCaption ? { promoVideoCaption: ev.promoVideoCaption } : {}),
            ...(ev.promoTranscript ? { promoTranscript: ev.promoTranscript } : {}),
            ...(ev.relatedCourseId ? { relatedCourseId: ev.relatedCourseId } : {}),
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
        await onWriteAudit({
          action: 'IMPORT_PROGRAMMES',
          targetCollection: 'programmes',
          targetId: 'defaults',
          summary: `Imported ${WORKSHOP_EVENTS.length} default workshops to Firestore programmes`
        });
        setProgMsg(`Imported ${WORKSHOP_EVENTS.length} starter programmes & workshops.`);
        await onRefreshData();
        onRefreshPublic();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'programmes/defaults');
      } finally {
        setProgBusy(false);
      }
    };

    const handleSaveProgramme = async (e: React.FormEvent) => {
      e.preventDefault();
      setProgBusy(true);
      setProgMsg(null);
      const id = editingProgId || `prog_${Date.now()}`;
      const slug = progTitleEn
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || id;

      const parsedHighlightsEn = progHighlightsEn
        .split('\n')
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 12);
      const parsedHighlightsRw = progHighlightsRw
        .split('\n')
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 12);
      const cleanGallery = progGalleryPhotos
        .filter((p) => p.url && p.url.trim())
        .slice(0, 20)
        .map((p) => ({
          url: p.url.trim().slice(0, 500),
          ...(p.captionEn?.trim() ? { captionEn: p.captionEn.trim().slice(0, 180) } : {}),
          ...(p.captionRw?.trim() ? { captionRw: p.captionRw.trim().slice(0, 180) } : {})
        }));
      const galleryJson = cleanGallery.length > 0 ? JSON.stringify(cleanGallery).slice(0, 24000) : '';
      const cleanSpeakers = progSpeakers
        .filter((s) => s.name && s.name.trim())
        .slice(0, 12)
        .map((s) => ({
          name: s.name.trim().slice(0, 120),
          role: (s.role || 'Speaker').trim().slice(0, 120),
          ...(s.talkTitle?.trim() ? { talkTitle: s.talkTitle.trim().slice(0, 160) } : {}),
          ...(s.photoUrl?.trim() ? { photoUrl: s.photoUrl.trim().slice(0, 500) } : {})
        }));
      const speakersJson = cleanSpeakers.length > 0 ? JSON.stringify(cleanSpeakers).slice(0, 16000) : '';
      const cleanAgenda = progAgenda
        .filter((a) => a.title && a.title.trim())
        .slice(0, 20)
        .map((a) => ({
          time: (a.time || '').trim().slice(0, 40),
          title: a.title.trim().slice(0, 180),
          ...(a.speaker?.trim() ? { speaker: a.speaker.trim().slice(0, 120) } : {})
        }));
      const agendaJson = cleanAgenda.length > 0 ? JSON.stringify(cleanAgenda).slice(0, 16000) : '';

      try {
        await setDoc(doc(db, 'programmes', id), {
          id,
          slug: slug.slice(0, 120),
          type: progType,
          titleEn: progTitleEn.trim(),
          titleRw: progTitleRw.trim() || progTitleEn.trim(),
          descriptionEn: progDescEn.trim(),
          descriptionRw: progDescRw.trim() || progDescEn.trim(),
          dateLabel: progDateLabel.trim(),
          timeLabel: progTimeLabel.trim(),
          timezone: progTimezone.trim() || 'Africa/Kigali (CAT)',
          format: progFormat,
          locationEn: progLocEn.trim(),
          locationRw: progLocRw.trim() || progLocEn.trim(),
          languageLabel: progLangLabel.trim(),
          ...(progMeetingUrl.trim() ? { meetingUrl: progMeetingUrl.trim().slice(0, 400) } : {}),
          capacity: Number(progCapacity) || 0,
          ...(progEligibilityEn.trim()
            ? {
                eligibilityEn: progEligibilityEn.trim().slice(0, 300),
                eligibilityRw: progEligibilityEn.trim().slice(0, 300)
              }
            : {}),
          priceRwf: Number(progPriceRwf) || 0,
          status: progStatus,
          featured: progFeatured,
          speaker: progSpeaker.trim() || 'AI Education Rwanda',
          ...(progCoverUrl.trim() ? { coverImageUrl: progCoverUrl.trim().slice(0, 500) } : {}),
          ...(progAttendeeLabel.trim() ? { attendeeCountLabel: progAttendeeLabel.trim().slice(0, 80) } : {}),
          ...(progRecordingUrl.trim() ? { recordingUrl: progRecordingUrl.trim().slice(0, 500) } : {}),
          ...(progSlidesUrl.trim() ? { slidesUrl: progSlidesUrl.trim().slice(0, 500) } : {}),
          ...(progSlidesLabel.trim() ? { slidesLabel: progSlidesLabel.trim().slice(0, 140) } : {}),
          ...(progRecapEn.trim() ? { recapSummaryEn: progRecapEn.trim().slice(0, 6000) } : {}),
          ...(progRecapRw.trim() ? { recapSummaryRw: progRecapRw.trim().slice(0, 6000) } : {}),
          ...(parsedHighlightsEn.length > 0 ? { highlightsEn: parsedHighlightsEn } : {}),
          ...(parsedHighlightsRw.length > 0 ? { highlightsRw: parsedHighlightsRw } : {}),
          ...(galleryJson ? { galleryPhotosJson: galleryJson } : {}),
          ...(speakersJson ? { speakersJson } : {}),
          ...(agendaJson ? { agendaJson } : {}),
          ...(progAgendaSidePhoto.trim() ? { agendaSidePhotoUrl: progAgendaSidePhoto.trim().slice(0, 500) } : {}),
          ...(progPromoVideoUrl.trim() ? { promoVideoUrl: progPromoVideoUrl.trim().slice(0, 500) } : {}),
          ...(progPromoVideoTitle.trim() ? { promoVideoTitle: progPromoVideoTitle.trim().slice(0, 180) } : {}),
          ...(progPromoVideoCaption.trim() ? { promoVideoCaption: progPromoVideoCaption.trim().slice(0, 400) } : {}),
          ...(progPromoTranscript.trim() ? { promoTranscript: progPromoTranscript.trim().slice(0, 6000) } : {}),
          ...(progRelatedCourseId.trim() ? { relatedCourseId: progRelatedCourseId.trim().slice(0, 128) } : {}),
          updatedAt: serverTimestamp()
        });
        await onWriteAudit({
          action: editingProgId ? 'UPDATE_PROGRAMME' : 'CREATE_PROGRAMME',
          targetCollection: 'programmes',
          targetId: id,
          newState: `${progTitleEn.trim()} (${progStatus})`,
          summary: `${editingProgId ? 'Updated' : 'Created'} programme "${progTitleEn.trim()}"`
        });
        resetProgrammeForm();
        setProgMsg('Programme / event saved with recap & photos.');
        await onRefreshData();
        onRefreshPublic();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `programmes/${id}`);
      } finally {
        setProgBusy(false);
      }
    };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {editingProgId ? 'Edit Programme / Event' : 'Create Programme or Live Event'}
            </h2>
            <button
              type="button"
              disabled={progBusy}
              onClick={handleImportDefaultWorkshops}
              className="px-3.5 py-2 text-sm font-medium border border-black/15 rounded-lg"
            >
              Import Default Workshops
            </button>
          </div>

          <form onSubmit={handleSaveProgramme} className="space-y-3 text-[15px]">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Type</label>
                <select
                  value={progType}
                  onChange={(e) => setProgType(e.target.value as ProgrammeRecord['type'])}
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="workshop">Workshop</option>
                  <option value="webinar">Webinar</option>
                  <option value="bootcamp">Bootcamp</option>
                  <option value="cohort">Cohort Intake</option>
                  <option value="upcoming_course">Upcoming Course</option>
                  <option value="special_programme">Special Programme</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Status</label>
                <select
                  value={progStatus}
                  onChange={(e) => setProgStatus(e.target.value as ProgrammeRecord['status'])}
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="registration_open">Registration Open</option>
                  <option value="fully_booked">Fully Booked</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={progTitleEn}
                onChange={(e) => setProgTitleEn(e.target.value)}
                placeholder="Title (English)"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={progTitleRw}
                onChange={(e) => setProgTitleRw(e.target.value)}
                placeholder="Title (Kinyarwanda)"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>

            <textarea
              rows={2}
              required
              value={progDescEn}
              onChange={(e) => setProgDescEn(e.target.value)}
              placeholder="Description (English)..."
              className="w-full px-3 py-2 border border-black/15 rounded-lg"
            />
            <textarea
              rows={2}
              value={progDescRw}
              onChange={(e) => setProgDescRw(e.target.value)}
              placeholder="Description (Kinyarwanda, optional)..."
              className="w-full px-3 py-2 border border-black/15 rounded-lg"
            />

            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={progDateLabel}
                onChange={(e) => setProgDateLabel(e.target.value)}
                placeholder="Date label"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                required
                value={progTimeLabel}
                onChange={(e) => setProgTimeLabel(e.target.value)}
                placeholder="Time"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                required
                value={progTimezone}
                onChange={(e) => setProgTimezone(e.target.value)}
                placeholder="Timezone"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <select
                value={progFormat}
                onChange={(e) => setProgFormat(e.target.value as ProgrammeRecord['format'])}
                className="px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="online">Online</option>
                <option value="kigali_in_person">Kigali In-Person</option>
                <option value="hybrid">Hybrid</option>
              </select>
              <input
                type="number"
                min={0}
                value={progCapacity}
                onChange={(e) => setProgCapacity(Number(e.target.value))}
                placeholder="Capacity"
                className="px-3 py-2 tabular-nums border border-black/15 rounded-lg"
              />
              <input
                type="number"
                min={0}
                value={progPriceRwf}
                onChange={(e) => setProgPriceRwf(Number(e.target.value))}
                placeholder="Fee RWF (0=free)"
                className="px-3 py-2 tabular-nums border border-black/15 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={progLocEn}
                onChange={(e) => setProgLocEn(e.target.value)}
                placeholder="Location (EN)"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                required
                value={progSpeaker}
                onChange={(e) => setProgSpeaker(e.target.value)}
                placeholder="Speaker / Facilitator"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="url"
                value={progMeetingUrl}
                onChange={(e) => setProgMeetingUrl(e.target.value)}
                placeholder="Meeting URL (optional)"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={progEligibilityEn}
                onChange={(e) => setProgEligibilityEn(e.target.value)}
                placeholder="Eligibility note (optional)"
                className="px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={progFeatured}
                onChange={(e) => setProgFeatured(e.target.checked)}
              />
              <span>Feature this programme in Events spotlight</span>
            </label>

            {/* Post-Event Recap, Photos & Resources */}
            <div className="pt-4 mt-2 border-t border-black/[0.08] space-y-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#007A38] font-semibold">
                  Event Cover, Photos & Post-Event Recap
                </p>
                <p className="text-xs text-[#5D5D66] mt-0.5">
                  Upload photos, recap notes, replay video, and slides so visitors get a full recap page after the event ends.
                </p>
              </div>

              {progUploadError && (
                <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#DC2626]/20 rounded-lg px-3 py-2">
                  {progUploadError}
                </p>
              )}

              {/* Cover Photo */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#14191F]">
                  Cover Photo (Event Card & Recap Hero)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={progCoverUrl}
                    onChange={(e) => setProgCoverUrl(e.target.value)}
                    placeholder="/api/files/... or https://..."
                    className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg text-sm"
                  />
                  <label className="px-3 py-2 text-xs font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg cursor-pointer whitespace-nowrap shrink-0">
                    {progUploadingField === 'cover' ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={progUploadingField !== null}
                      onChange={(e) => {
                        void handleUploadCover(e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {progCoverUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={progCoverUrl}
                      alt="Cover preview"
                      className="w-24 h-14 object-cover rounded-lg border border-black/10"
                    />
                    <button
                      type="button"
                      onClick={() => setProgCoverUrl('')}
                      className="text-xs text-[#DC2626] hover:underline"
                    >
                      Remove cover
                    </button>
                  </div>
                )}
              </div>

              {/* Attendee Highlight & Replay Video */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={progAttendeeLabel}
                  onChange={(e) => setProgAttendeeLabel(e.target.value)}
                  placeholder="Attendance stat (e.g. 86 attendees)"
                  className="px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={progRecordingUrl}
                  onChange={(e) => setProgRecordingUrl(e.target.value)}
                  placeholder="Replay Video URL (YouTube/Vimeo/MP4)"
                  className="px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
              </div>

              {/* Slides / Resources */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#14191F]">
                  Slides / Workshop Handout (PDF or Link)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={progSlidesUrl}
                    onChange={(e) => setProgSlidesUrl(e.target.value)}
                    placeholder="Slides URL or upload PDF"
                    className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg text-sm"
                  />
                  <label className="px-3 py-2 text-xs font-semibold text-[#14191F] bg-[#EEF2F6] hover:bg-[#E2E8F0] border border-black/10 rounded-lg cursor-pointer whitespace-nowrap shrink-0">
                    {progUploadingField === 'slides' ? 'Uploading...' : 'Upload PDF'}
                    <input
                      type="file"
                      accept=".pdf,.pptx,.docx,.zip,.png,.jpg,.jpeg"
                      disabled={progUploadingField !== null}
                      onChange={(e) => {
                        void handleUploadSlides(e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={progSlidesLabel}
                    onChange={(e) => setProgSlidesLabel(e.target.value)}
                    placeholder="Slides button label (optional)"
                    className="px-3 py-2 border border-black/15 rounded-lg text-sm"
                  />
                  <select
                    value={progRelatedCourseId}
                    onChange={(e) => setProgRelatedCourseId(e.target.value)}
                    className="px-3 py-2 border border-black/15 rounded-lg bg-white text-sm"
                  >
                    <option value="">Recommended next course (optional)</option>
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Photo Gallery Uploader */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-[#14191F]">
                    Event Photo Gallery ({progGalleryPhotos.length}/20)
                  </label>
                  <label className="px-3 py-1.5 text-xs font-semibold text-[#0077B3] bg-[#E8F6FC] hover:bg-[#D5EEFA] rounded-lg cursor-pointer whitespace-nowrap">
                    {progUploadingField === 'gallery' ? 'Uploading...' : '+ Upload Multiple Photos'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      disabled={progUploadingField !== null || progGalleryPhotos.length >= 20}
                      onChange={(e) => {
                        void handleUploadGalleryFiles(e.target.files);
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={progGalleryDraftUrl}
                    onChange={(e) => setProgGalleryDraftUrl(e.target.value)}
                    placeholder="Or paste photo URL..."
                    className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={progGalleryDraftCap}
                    onChange={(e) => setProgGalleryDraftCap(e.target.value)}
                    placeholder="Caption (optional)"
                    className="w-36 px-3 py-1.5 border border-black/15 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = progGalleryDraftUrl.trim();
                      if (!clean || progGalleryPhotos.length >= 20) return;
                      setProgGalleryPhotos((prev) => [
                        ...prev,
                        {
                          url: clean,
                          ...(progGalleryDraftCap.trim()
                            ? { captionEn: progGalleryDraftCap.trim() }
                            : {})
                        }
                      ]);
                      setProgGalleryDraftUrl('');
                      setProgGalleryDraftCap('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-black/15 rounded-lg hover:border-[#007A38]"
                  >
                    Add
                  </button>
                </div>

                {progGalleryPhotos.length > 0 && (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {progGalleryPhotos.map((photo, idx) => (
                      <div
                        key={`${photo.url}-${idx}`}
                        className="flex items-center gap-2.5 bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-2"
                      >
                        <img
                          src={photo.url}
                          alt={photo.captionEn || `Event photo ${idx + 1}`}
                          className="w-14 h-10 object-cover rounded shrink-0 border border-black/10"
                        />
                        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            value={photo.captionEn || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setProgGalleryPhotos((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, captionEn: val } : item
                                )
                              );
                            }}
                            placeholder="Caption (EN)"
                            className="px-2 py-1 text-xs bg-white border border-black/10 rounded"
                          />
                          <input
                            type="text"
                            value={photo.captionRw || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setProgGalleryPhotos((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, captionRw: val } : item
                                )
                              );
                            }}
                            placeholder="Caption (RW)"
                            className="px-2 py-1 text-xs bg-white border border-black/10 rounded"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setProgGalleryPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-[#DC2626] font-medium px-2 py-1 hover:bg-[#FEF2F2] rounded shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recap Write-up */}
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={progRecapEn}
                  onChange={(e) => setProgRecapEn(e.target.value)}
                  placeholder="Full event recap (English) — supports ### Headings and - bullets..."
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
                <textarea
                  rows={3}
                  value={progRecapRw}
                  onChange={(e) => setProgRecapRw(e.target.value)}
                  placeholder="Full event recap (Kinyarwanda, optional)..."
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
              </div>

              {/* Key Takeaways */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <textarea
                  rows={3}
                  value={progHighlightsEn}
                  onChange={(e) => setProgHighlightsEn(e.target.value)}
                  placeholder="Key takeaways EN (one per line)"
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
                <textarea
                  rows={3}
                  value={progHighlightsRw}
                  onChange={(e) => setProgHighlightsRw(e.target.value)}
                  placeholder="Key takeaways RW (one per line)"
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm"
                />
              </div>

              {/* Speakers Lineup Builder */}
              <div className="pt-3 border-t border-black/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-medium text-[#14191F]">
                    Speakers Lineup ({progSpeakers.length}/12)
                  </label>
                  <button
                    type="button"
                    disabled={progSpeakers.length >= 12}
                    onClick={() =>
                      setProgSpeakers((prev) => [
                        ...prev,
                        { name: '', role: '', talkTitle: '', photoUrl: '' }
                      ])
                    }
                    className="px-3 py-1 text-xs font-semibold text-[#0077B3] bg-[#E8F6FC] hover:bg-[#D5EEFA] rounded-lg"
                  >
                    + Add Speaker
                  </button>
                </div>

                {progSpeakers.map((sp, idx) => (
                  <div
                    key={idx}
                    className="bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-2.5 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={sp.name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProgSpeakers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: v } : item))
                          );
                        }}
                        placeholder="Speaker name"
                        className="px-2.5 py-1.5 text-xs bg-white border border-black/15 rounded"
                      />
                      <input
                        type="text"
                        value={sp.role}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProgSpeakers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, role: v } : item))
                          );
                        }}
                        placeholder="Role (e.g. AI Educator)"
                        className="px-2.5 py-1.5 text-xs bg-white border border-black/15 rounded"
                      />
                      <input
                        type="text"
                        value={sp.talkTitle || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProgSpeakers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, talkTitle: v } : item))
                          );
                        }}
                        placeholder="Talk title (optional)"
                        className="px-2.5 py-1.5 text-xs bg-white border border-black/15 rounded"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      {sp.photoUrl && (
                        <img
                          src={sp.photoUrl}
                          alt={sp.name || 'Speaker'}
                          className="w-8 h-8 rounded object-cover border border-black/10 shrink-0"
                        />
                      )}
                      <input
                        type="text"
                        value={sp.photoUrl || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setProgSpeakers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, photoUrl: v } : item))
                          );
                        }}
                        placeholder="Photo URL or upload"
                        className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-white border border-black/15 rounded"
                      />
                      <label className="px-2.5 py-1 text-xs font-medium bg-white border border-black/15 rounded cursor-pointer whitespace-nowrap">
                        {progUploadingField === 'speaker_photo' ? '...' : 'Upload'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={progUploadingField !== null}
                          onChange={(e) => {
                            void handleUploadSpeakerPhoto(idx, e.target.files?.[0]);
                            e.currentTarget.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setProgSpeakers((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-[#DC2626] px-2 py-1 hover:bg-[#FEF2F2] rounded"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Event Schedule / Agenda Builder */}
              <div className="pt-3 border-t border-black/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-medium text-[#14191F]">
                    Agenda / Schedule ({progAgenda.length}/20)
                  </label>
                  <button
                    type="button"
                    disabled={progAgenda.length >= 20}
                    onClick={() =>
                      setProgAgenda((prev) => [...prev, { time: '', title: '', speaker: '' }])
                    }
                    className="px-3 py-1 text-xs font-semibold text-[#007A38] bg-[#ECF9F2] hover:bg-[#D5F0E2] rounded-lg"
                  >
                    + Add Slot
                  </button>
                </div>

                {progAgenda.map((slot, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-1.5 items-center bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-2"
                  >
                    <input
                      type="text"
                      value={slot.time}
                      onChange={(e) => {
                        const v = e.target.value;
                        setProgAgenda((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, time: v } : item))
                        );
                      }}
                      placeholder="9:00 AM"
                      className="col-span-3 px-2 py-1.5 text-xs bg-white border border-black/15 rounded"
                    />
                    <input
                      type="text"
                      value={slot.title}
                      onChange={(e) => {
                        const v = e.target.value;
                        setProgAgenda((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: v } : item))
                        );
                      }}
                      placeholder="Session title"
                      className="col-span-5 px-2 py-1.5 text-xs bg-white border border-black/15 rounded"
                    />
                    <input
                      type="text"
                      value={slot.speaker || ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setProgAgenda((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, speaker: v } : item))
                        );
                      }}
                      placeholder="Speaker"
                      className="col-span-3 px-2 py-1.5 text-xs bg-white border border-black/15 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProgAgenda((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-xs text-[#DC2626] font-bold text-center"
                      aria-label="Remove agenda slot"
                    >
                      ×
                    </button>
                  </div>
                ))}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={progAgendaSidePhoto}
                    onChange={(e) => setProgAgendaSidePhoto(e.target.value)}
                    placeholder="Optional side photo URL beside Agenda"
                    className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg text-xs"
                  />
                  <label className="px-3 py-1.5 text-xs font-medium bg-[#EEF2F6] border border-black/10 rounded-lg cursor-pointer whitespace-nowrap">
                    {progUploadingField === 'agenda_photo' ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={progUploadingField !== null}
                      onChange={(e) => {
                        void handleUploadAgendaPhoto(e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Before the Day Invitation Video & Transcript */}
              <div className="pt-3 border-t border-black/[0.06] space-y-2">
                <label className="block text-sm font-medium text-[#14191F]">
                  “Before the Day” Invitation Video & Transcript (Optional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={progPromoVideoUrl}
                    onChange={(e) => setProgPromoVideoUrl(e.target.value)}
                    placeholder="Promo video URL (YouTube/Vimeo/MP4)"
                    className="px-3 py-2 border border-black/15 rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={progPromoVideoTitle}
                    onChange={(e) => setProgPromoVideoTitle(e.target.value)}
                    placeholder="Video headline"
                    className="px-3 py-2 border border-black/15 rounded-lg text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={progPromoVideoCaption}
                  onChange={(e) => setProgPromoVideoCaption(e.target.value)}
                  placeholder="Short note / speaker credit (e.g. Hosted by ... · 1:45)"
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-xs"
                />
                <textarea
                  rows={3}
                  value={progPromoTranscript}
                  onChange={(e) => setProgPromoTranscript(e.target.value)}
                  placeholder="Optional transcript shown under “Read the transcript”..."
                  className="w-full px-3 py-2 border border-black/15 rounded-lg text-xs"
                />
              </div>
            </div>

            {progMsg && <p className="text-[15px] text-[#007A38] font-medium">{progMsg}</p>}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={progBusy || progUploadingField !== null}
                className="px-5 py-2.5 font-medium text-white bg-[#14191F] rounded-lg disabled:opacity-60"
              >
                {progBusy ? 'Saving...' : editingProgId ? 'Update Programme' : 'Publish Programme'}
              </button>
              {editingProgId && (
                <button
                  type="button"
                  onClick={resetProgrammeForm}
                  className="px-3.5 py-2.5 border border-black/15 rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              Live Programmes & Events ({programmes.length})
            </h2>
            {programmes.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66]">
                No custom Firestore programmes saved yet (Events page displays built-in starter workshops until imported or created).
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {programmes.map((pr) => {
                  const regs = eventRegistrations.filter(
                    (r) => r.eventId === pr.id && r.status === 'registered'
                  );
                  const rsvpCount = regs.length;
                  const isNotifying = notifyProgId === pr.id;
                  return (
                    <div key={pr.id} className="py-3.5 first:pt-0 last:pb-0 text-[15px] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#14191F]">{pr.titleEn}</span>
                        <span className="text-sm font-medium uppercase text-[#007A38]">
                          {pr.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[#5D5D66]">
                        {pr.type} · {pr.dateLabel} · {pr.timeLabel} ({pr.timezone}) · RSVPs: {rsvpCount}/{pr.capacity || '∞'}
                      </p>
                      {(pr.coverImageUrl || pr.recordingUrl || pr.recapSummaryEn || pr.galleryPhotosJson || pr.speakersJson || pr.agendaJson || pr.promoVideoUrl) && (
                        <p className="text-xs font-mono text-[#007A38]">
                          {[
                            pr.coverImageUrl ? 'Cover' : null,
                            parseGalleryJson(pr.galleryPhotosJson).length > 0
                              ? `${parseGalleryJson(pr.galleryPhotosJson).length} photos`
                              : null,
                            parseSpeakersJson(pr.speakersJson).length > 0
                              ? `${parseSpeakersJson(pr.speakersJson).length} speakers`
                              : null,
                            parseAgendaJson(pr.agendaJson).length > 0
                              ? `${parseAgendaJson(pr.agendaJson).length} agenda slots`
                              : null,
                            pr.promoVideoUrl ? 'Promo video' : null,
                            pr.recordingUrl ? 'Replay' : null,
                            pr.slidesUrl ? 'Slides' : null,
                            pr.recapSummaryEn ? 'Recap ready' : null
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProgId(pr.id);
                            setProgType(pr.type);
                            setProgTitleEn(pr.titleEn);
                            setProgTitleRw(pr.titleRw);
                            setProgDescEn(pr.descriptionEn);
                            setProgDescRw(pr.descriptionRw);
                            setProgDateLabel(pr.dateLabel);
                            setProgTimeLabel(pr.timeLabel);
                            setProgTimezone(pr.timezone);
                            setProgFormat(pr.format);
                            setProgLocEn(pr.locationEn);
                            setProgLocRw(pr.locationRw);
                            setProgLangLabel(pr.languageLabel);
                            setProgMeetingUrl(pr.meetingUrl || '');
                            setProgCapacity(pr.capacity);
                            setProgPriceRwf(pr.priceRwf);
                            setProgEligibilityEn(pr.eligibilityEn || '');
                            setProgSpeaker(pr.speaker);
                            setProgStatus(pr.status);
                            setProgFeatured(pr.featured);
                            setProgCoverUrl(pr.coverImageUrl || '');
                            setProgAttendeeLabel(pr.attendeeCountLabel || '');
                            setProgRecordingUrl(pr.recordingUrl || '');
                            setProgSlidesUrl(pr.slidesUrl || '');
                            setProgSlidesLabel(pr.slidesLabel || '');
                            setProgRecapEn(pr.recapSummaryEn || '');
                            setProgRecapRw(pr.recapSummaryRw || '');
                            setProgHighlightsEn((pr.highlightsEn || []).join('\n'));
                            setProgHighlightsRw((pr.highlightsRw || []).join('\n'));
                            setProgGalleryPhotos(parseGalleryJson(pr.galleryPhotosJson));
                            setProgSpeakers(parseSpeakersJson(pr.speakersJson));
                            setProgAgenda(parseAgendaJson(pr.agendaJson));
                            setProgAgendaSidePhoto(pr.agendaSidePhotoUrl || '');
                            setProgPromoVideoUrl(pr.promoVideoUrl || '');
                            setProgPromoVideoTitle(pr.promoVideoTitle || '');
                            setProgPromoVideoCaption(pr.promoVideoCaption || '');
                            setProgPromoTranscript(pr.promoTranscript || '');
                            setProgRelatedCourseId(pr.relatedCourseId || '');
                            setProgUploadError(null);
                          }}
                          className="px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const dupId = `prog_${Date.now()}`;
                            await setDoc(doc(db, 'programmes', dupId), {
                              ...pr,
                              id: dupId,
                              titleEn: `${pr.titleEn} (Copy)`,
                              titleRw: `${pr.titleRw} (Copy)`,
                              status: 'draft',
                              updatedAt: serverTimestamp()
                            });
                            await onRefreshData();
                          }}
                          className="px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isNotifying) {
                              setNotifyProgId(null);
                              return;
                            }
                            setNotifyProgId(pr.id);
                            setProgAlertTitle(`Session Reminder: ${pr.titleEn}`);
                            setProgAlertMsg(
                              `Your session "${pr.titleEn}" takes place on ${pr.dateLabel} at ${pr.timeLabel} (${pr.timezone}). ${
                                pr.meetingUrl ? `Join link: ${pr.meetingUrl}` : `Location: ${pr.locationEn}`
                              }`
                            );
                          }}
                          className="px-3 py-1.5 text-sm font-medium border border-[#007A38]/40 text-[#007A38] bg-[#ECF9F2] rounded-lg hover:bg-[#E4F7F0]"
                        >
                          Notify Registrants ({rsvpCount})
                        </button>
                      </div>

                      {isNotifying && (
                        <div className="mt-2 p-4 bg-[#F4F7FA] border border-black/10 rounded-xl space-y-3">
                          <p className="font-semibold text-[#14191F]">
                            Notify {rsvpCount} registered attendees via Email &amp; SMS
                          </p>
                          <input
                            type="text"
                            value={progAlertTitle}
                            onChange={(e) => setProgAlertTitle(e.target.value)}
                            placeholder="Alert subject..."
                            className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg text-[15px]"
                          />
                          <textarea
                            rows={2}
                            value={progAlertMsg}
                            onChange={(e) => setProgAlertMsg(e.target.value)}
                            placeholder="Reminder details..."
                            className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg text-[15px]"
                          />
                          <div className="flex flex-wrap items-center gap-4 text-sm text-[#14191F]">
                            <label className="inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={progSendEmail}
                                onChange={(e) => setProgSendEmail(e.target.checked)}
                              />
                              <span>Email</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={progSendSms}
                                onChange={(e) => setProgSendSms(e.target.checked)}
                              />
                              <span>SMS</span>
                            </label>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={progBusy || rsvpCount === 0}
                              onClick={async () => {
                                if (!progAlertTitle.trim() || !progAlertMsg.trim()) return;
                                setProgBusy(true);
                                setProgMsg(null);
                                try {
                                  const recipients: NotificationRecipientInput[] = regs.map((r) => {
                                    const matched =
                                      users.find((u) => u.uid === r.userId) ||
                                      users.find(
                                        (u) =>
                                          u.email.toLowerCase() === r.attendeeEmail.toLowerCase()
                                      );
                                    return {
                                      uid: matched?.uid || r.userId,
                                      email: matched?.email || r.attendeeEmail,
                                      phone: matched?.phoneNumber,
                                      name: matched?.displayName || r.attendeeName,
                                      notifyEmail: matched?.notifyEmail !== false,
                                      notifySms: matched?.notifySms !== false
                                    };
                                  });
                                  const res = await batchCreateAndDispatchNotifications({
                                    authUser: user,
                                    recipients,
                                    title: progAlertTitle.trim(),
                                    message: progAlertMsg.trim(),
                                    category: 'programme',
                                    sendInApp: true,
                                    sendEmail: progSendEmail,
                                    sendSms: progSendSms
                                  });
                                  await onWriteAudit({
                                    action: 'NOTIFY_PROGRAMME_REGISTRANTS',
                                    targetCollection: 'notifications',
                                    targetId: pr.id,
                                    newState: `${recipients.length} notified`,
                                    summary: `Sent reminder for ${pr.titleEn} to ${recipients.length} attendees`
                                  });
                                  setProgMsg(
                                    `Notified ${recipients.length} registrants for ${pr.titleEn}: ${formatDispatchSummary(res)}`
                                  );
                                  setNotifyProgId(null);
                                } finally {
                                  setProgBusy(false);
                                }
                              }}
                              className="px-4 py-2 text-sm font-medium text-white bg-[#007A38] rounded-lg disabled:opacity-50"
                            >
                              {progBusy ? 'Sending...' : 'Send Programme Reminder'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setNotifyProgId(null)}
                              className="px-3 py-2 text-sm border border-black/15 bg-white rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              Event Registrations ({eventRegistrations.length})
            </h2>
            {eventRegistrations.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66]">No workshop RSVPs recorded yet.</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {eventRegistrations.map((reg) => (
                  <div key={reg.id} className="py-3 text-[15px] flex justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#14191F]">
                        {reg.attendeeName} ({reg.attendeeEmail})
                      </p>
                      <p className="text-[#5D5D66]">{reg.eventTitle}</p>
                    </div>
                    <span className="text-sm font-medium text-[#007A38] shrink-0">
                      {reg.attendanceMode} · {reg.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SECTION: PROJECT REVIEWS & PERSISTED RUBRIC
  // =========================================================================
  if (section === 'reviews') {
    const totalWeight =
      rubricWeights.problem +
      rubricWeights.approach +
      rubricWeights.implementation +
      rubricWeights.testing +
      rubricWeights.docs;

    return (
      <div className="space-y-6">
        <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                Evaluation Rubric Criteria Weights
              </h2>
              <select
                value={rubricCourseId}
                onChange={(e) => setRubricCourseId(e.target.value)}
                className="px-2.5 py-1 text-sm border border-black/15 rounded-lg bg-white"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-sm font-mono tabular-nums ${
                  totalWeight === 100 ? 'text-[#007A38]' : 'text-[#DC2626]'
                }`}
              >
                Total: {totalWeight}%
              </span>
              <button
                type="button"
                disabled={rubricBusy}
                onClick={handleSaveRubric}
                className="px-3.5 py-1.5 text-sm font-medium text-white bg-[#14191F] rounded-lg"
              >
                {rubricBusy ? 'Saving...' : 'Save Rubric to Firestore'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-[15px]">
            {(
              [
                ['problem', 'Problem Framing'],
                ['approach', 'AI Approach'],
                ['implementation', 'Implementation'],
                ['testing', 'Testing & Eval'],
                ['docs', 'Documentation']
              ] as const
            ).map(([k, label]) => (
              <div key={k} className="bg-white border border-black/[0.08] rounded-xl p-3">
                <label className="block text-[#5D5D66] mb-1">{label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={rubricWeights[k]}
                  onChange={(e) =>
                    setRubricWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-1.5 text-[15px] tabular-nums border border-black/15 rounded"
                />
              </div>
            ))}
            <div className="bg-white border border-black/[0.08] rounded-xl p-3">
              <label className="block text-[#5D5D66] mb-1">Pass Score %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={rubricPassThreshold}
                onChange={(e) => setRubricPassThreshold(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-[15px] tabular-nums border border-black/15 rounded"
              />
            </div>
          </div>
          {rubricMsg && <p className="text-[15px] text-[#007A38] font-medium">{rubricMsg}</p>}
        </div>

        {submissions.length === 0 ? (
          <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 text-[15px] text-[#5D5D66]">
            No learner project submissions yet.
          </div>
        ) : (
          submissions.map((sub) => {
            const courseRubric =
              rubrics.find((r) => r.courseId === sub.courseId) ||
              rubrics.find((r) => r.courseId === 'challenge-28') ||
              null;
            const criteriaList: RubricCriterionWeight[] = parseRubricCriteria(courseRubric);
            let parsedSavedCriteria: Record<string, number> = {};
            if (sub.criterionScoresJson) {
              try {
                const raw = JSON.parse(sub.criterionScoresJson) as Record<string, number>;
                if (raw && typeof raw === 'object') parsedSavedCriteria = raw;
              } catch {
                parsedSavedCriteria = {};
              }
            }
            const activeCritScores = subCriterionScores[sub.id] ?? parsedSavedCriteria;
            const isRubricExpanded = expandedRubricSubId === sub.id;

            return (
              <div
                key={sub.id}
                className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">
                      {sub.title}
                    </h3>
                    <p className="text-[15px] text-[#5D5D66]">
                      {sub.userName} ({sub.userEmail}) · {sub.courseId} ·{' '}
                      <span className="font-medium text-[#14191F]">
                        {sub.customProjectTitle || sub.projectKey.replace(/_/g, ' ')}
                      </span>{' '}
                      · {sub.toolsUsed.join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isRubricExpanded && !subCriterionScores[sub.id]) {
                          const seed: Record<string, number> = {};
                          criteriaList.forEach((c) => {
                            seed[c.id] =
                              typeof parsedSavedCriteria[c.id] === 'number'
                                ? parsedSavedCriteria[c.id]
                                : (reviewScores[sub.id] ?? sub.score ?? 85);
                          });
                          setSubCriterionScores((prev) => ({ ...prev, [sub.id]: seed }));
                        }
                        setExpandedRubricSubId(isRubricExpanded ? null : sub.id);
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-black/15 rounded-lg hover:border-black/35 bg-[#F4F7FA]"
                    >
                      {isRubricExpanded ? 'Hide Rubric Matrix' : 'Score by Rubric Criteria'}
                    </button>
                    <span className="text-sm font-medium uppercase text-[#007A38]">
                      {sub.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
                <p className="text-[15px] text-[#5D5D66]">{sub.problemStatement}</p>
                <p className="text-[15px] text-[#14191F] bg-[#F4F7FA] p-3.5 rounded-lg">
                  {sub.documentationSummary}
                </p>
                {Object.keys(parsedSavedCriteria).length > 0 && !isRubricExpanded && (
                  <div className="flex flex-wrap gap-1.5">
                    {criteriaList.map((c) =>
                      typeof parsedSavedCriteria[c.id] === 'number' ? (
                        <span
                          key={c.id}
                          className="text-xs font-mono bg-[#EEF2F6] border border-black/[0.06] rounded-md px-2 py-1 text-[#14191F]"
                        >
                          {c.labelEn}: {parsedSavedCriteria[c.id]}/100 ({c.weightPct}%)
                        </span>
                      ) : null
                    )}
                  </div>
                )}

                {isRubricExpanded && (
                  <div className="bg-[#F4F7FA] border border-black/10 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#14191F]">
                        Course Rubric Matrix ({criteriaList.length} criteria · pass ≥
                        {courseRubric?.passThreshold ?? 70}%)
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const summaryLines = criteriaList.map(
                            (c) =>
                              `${c.labelEn} (${c.weightPct}%): ${activeCritScores[c.id] ?? 85}/100`
                          );
                          const weighted = reviewScores[sub.id] ?? sub.score ?? 85;
                          setReviewNotes((prev) => ({
                            ...prev,
                            [sub.id]: `Rubric Breakdown (Overall ${weighted}%): ${summaryLines.join(' · ')}`
                          }));
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-white border border-black/15 rounded-lg hover:border-black/35"
                      >
                        Insert Breakdown into Feedback
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {criteriaList.map((c) => {
                        const val = activeCritScores[c.id] ?? 85;
                        return (
                          <div
                            key={c.id}
                            className="bg-white border border-black/[0.08] rounded-lg p-2.5 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#14191F] truncate">
                                {c.labelEn}
                              </span>
                              <span className="font-mono text-[#007A38] shrink-0">
                                {c.weightPct}%
                              </span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={val}
                              onChange={(e) => {
                                const clamped = Math.max(
                                  0,
                                  Math.min(100, Number(e.target.value) || 0)
                                );
                                const nextMap = { ...activeCritScores, [c.id]: clamped };
                                setSubCriterionScores((prev) => ({ ...prev, [sub.id]: nextMap }));
                                const wSum = criteriaList.reduce(
                                  (acc, item) => acc + item.weightPct,
                                  0
                                );
                                const weighted =
                                  wSum > 0
                                    ? Math.round(
                                        criteriaList.reduce(
                                          (acc, item) =>
                                            acc + (nextMap[item.id] ?? 85) * item.weightPct,
                                          0
                                        ) / wSum
                                      )
                                    : clamped;
                                setReviewScores((prev) => ({ ...prev, [sub.id]: weighted }));
                              }}
                              className="w-full px-2 py-1 text-sm tabular-nums border border-black/15 rounded"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {sub.artifactUrl &&
                  (isProtectedUploadUrl(sub.artifactUrl) ? (
                    <button
                      type="button"
                      onClick={() => openProtectedFile(sub.artifactUrl!, user)}
                      className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#007A38] underline hover:text-[#00662F]"
                    >
                      Download Attached Submission File
                    </button>
                  ) : (
                    <a
                      href={sub.artifactUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[15px] text-[#007A38] underline break-all"
                    >
                      {sub.artifactUrl}
                    </a>
                  ))}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={reviewScores[sub.id] ?? sub.score ?? 85}
                    onChange={(e) =>
                      setReviewScores((prev) => ({ ...prev, [sub.id]: Number(e.target.value) }))
                    }
                    className="sm:col-span-2 px-3 py-2 text-[15px] tabular-nums border border-black/15 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Instructor rubric feedback..."
                    value={reviewNotes[sub.id] ?? sub.reviewerFeedback ?? ''}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                    }
                    className="sm:col-span-6 px-3 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleGradeSubmission(sub, 'approved')}
                    className="sm:col-span-2 px-3 py-2 text-[15px] font-medium text-white bg-[#007A38] rounded-lg"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGradeSubmission(sub, 'needs_revision')}
                    className="sm:col-span-2 px-3 py-2 text-[15px] font-medium text-[#14191F] border border-black/15 rounded-lg"
                  >
                    Needs Revision
                  </button>
                </div>
              </div>
            );
          })
        )}

        {pagination?.submissions?.hasMore && onLoadMore && (
          <div className="pt-2 flex items-center justify-between text-sm">
            <span className="text-[#5D5D66]">Showing {submissions.length} submissions</span>
            <button
              type="button"
              disabled={pagination.submissions.loadingMore}
              onClick={() => onLoadMore('submissions')}
              className="px-3 py-1.5 border border-black/15 rounded-lg bg-white hover:border-black/35 disabled:opacity-50"
            >
              {pagination.submissions.loadingMore ? 'Loading...' : 'Load More Submissions'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SECTION: CERTIFICATES + ELIGIBILITY QUEUE
  // =========================================================================
  if (section === 'certificates') {
    const minQuizAvg = settings?.certificateMinQuizAvg ?? 70;
    const minProjScore = settings?.certificateMinProjectScore ?? 70;

    const eligibilityList = enrollments
      .filter((e) => e.status === 'active')
      .map((enr) => {
        const course = catalog.find((c) => c.id === enr.courseId);
        const publishedLessonIds = data.lessons
          .filter((l) => l.courseId === enr.courseId && l.enStatus === 'published')
          .map((l) => l.id);
        const evalRes = evaluateCertificateEligibility({
          enrollment: enr,
          course,
          quizAttempts,
          submissions,
          existingCerts: certificates,
          minQuizAvg,
          minProjectScore: minProjScore,
          publishedLessonIds
        });
        return { enr, course, evalRes };
      })
      .filter((item) => !item.evalRes.alreadyIssued)
      .sort((a, b) => Number(b.evalRes.eligible) - Number(a.evalRes.eligible));

    return (
      <div className="space-y-8">
        {/* Live Eligibility Queue */}
        <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                Live Certificate Eligibility Queue
              </h2>
              <p className="text-[15px] text-[#5D5D66]">
                Rules: 100% lessons completed · Quiz Avg ≥ {minQuizAvg}% · Approved Project ≥ {minProjScore}% (editable in Settings)
              </p>
            </div>
          </div>

          {eligibilityList.length === 0 ? (
            <p className="text-[15px] text-[#5D5D66]">
              All active learners either already hold certificates or none are enrolled yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eligibilityList.slice(0, 8).map(({ enr, course, evalRes }) => (
                <div
                  key={enr.id}
                  className="bg-white border border-black/[0.08] rounded-xl p-4 flex items-center justify-between gap-3 text-[15px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#14191F] truncate">{enr.userName}</p>
                    <p className="text-[#5D5D66] truncate">
                      {course?.code || enr.courseId} · Lessons {evalRes.completionPct}% · Quiz{' '}
                      {evalRes.quizAvg}% · Project {evalRes.projectScore}%
                    </p>
                    {!evalRes.eligible && (
                      <p className="text-sm text-[#D97706] mt-0.5">
                        Pending: {evalRes.reasons.join(' · ')}
                      </p>
                    )}
                  </div>
                  {evalRes.eligible ? (
                    <button
                      type="button"
                      disabled={certSaving}
                      onClick={() =>
                        issueCertificateForLearner({
                          targetUid: enr.userId,
                          learnerName: enr.userName,
                          courseId: enr.courseId,
                          score: evalRes.weightedFinalScore
                        })
                      }
                      className="px-3.5 py-2 text-sm font-medium text-white bg-[#007A38] rounded-lg shrink-0"
                    >
                      Issue ({evalRes.weightedFinalScore}%)
                    </button>
                  ) : (
                    <span className="text-sm font-medium text-[#5D5D66] shrink-0">In Progress</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-4">
              Issue Verified Certificate (Manual)
            </h2>
            <form onSubmit={handleIssueCertificate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Learner Full Name</label>
                <input
                  type="text"
                  required
                  value={certLearnerName}
                  onChange={(e) => setCertLearnerName(e.target.value)}
                  placeholder="e.g. Patrick Nshimiyimana"
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Learner Account</label>
                <select
                  value={certUserId}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setCertUserId(uid);
                    const found = users.find((u) => u.uid === uid);
                    if (found && !certLearnerName) setCertLearnerName(found.displayName);
                  }}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  <option value="">-- Current staff UID fallback --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Course</label>
                <select
                  value={certCourseId}
                  onChange={(e) => setCertCourseId(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Final Weighted Score (%)</label>
                <input
                  type="number"
                  min={70}
                  max={100}
                  required
                  value={certScore}
                  onChange={(e) => setCertScore(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                />
              </div>
              {certMsg && <p className="text-[15px] text-[#007A38] font-medium">{certMsg}</p>}
              <button
                type="submit"
                disabled={certSaving}
                className="w-full px-4 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg"
              >
                {certSaving ? 'Issuing...' : 'Issue Certificate'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">Issued Registry ({certificates.length})</h2>
            {certificates.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66]">No certificates issued in Firestore yet.</p>
            ) : (
              certificates.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-3 border-b border-black/[0.06] last:border-none text-[15px]"
                >
                  <div>
                    <p className="font-semibold text-[#14191F]">{c.learnerName}</p>
                    <p className="text-sm text-[#5D5D66]">
                      <span className="font-mono">{c.id}</span> · {c.courseId} · Score {c.finalScore}% · {c.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = c.status === 'valid' ? 'revoked' : 'valid';
                      await updateDoc(doc(db, 'certificates', c.id), { status: next });
                      await onWriteAudit({
                        action: 'CERTIFICATE_STATUS',
                        targetCollection: 'certificates',
                        targetId: c.id,
                        previousState: c.status,
                        newState: next,
                        summary: `Set certificate ${c.id} to ${next}`
                      });
                      await onRefreshData();
                    }}
                    className="px-3 py-1 border border-black/15 rounded-lg"
                  >
                    {c.status === 'valid' ? 'Revoke' : 'Restore'}
                  </button>
                </div>
              ))
            )}
            {pagination?.certificates?.hasMore && onLoadMore && (
              <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between text-sm">
                <span className="text-[#5D5D66]">Showing {certificates.length} certificates</span>
                <button
                  type="button"
                  disabled={pagination.certificates.loadingMore}
                  onClick={() => onLoadMore('certificates')}
                  className="px-3 py-1.5 border border-black/15 rounded-lg hover:border-black/35 disabled:opacity-50"
                >
                  {pagination.certificates.loadingMore ? 'Loading...' : 'Load More Certificates'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SECTION: COMMUNICATION (ANNOUNCEMENTS, NOTIFICATIONS & EMAIL TEMPLATES)
  // =========================================================================
  if (section === 'communication') {
    return (
      <div className="space-y-8">
        {/* Course, Cohort & Platform Activity Broadcast (In-App + Email + SMS) */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                Course, Cohort &amp; Activity Reminders (In-App + Email + SMS)
              </h2>
              <p className="text-[15px] text-[#5D5D66]">
                Notify learners automatically via email and SMS when it is time for their course, cohort live session, or platform activity.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm font-medium">
              <span className={integrations.emailActive ? 'text-[#007A38]' : 'text-[#5D5D66]'}>
                Email: {integrations.emailActive ? 'Active' : 'Configure in Integrations'}
              </span>
              <span className={integrations.smsActive ? 'text-[#007A38]' : 'text-[#5D5D66]'}>
                SMS: {integrations.smsActive ? 'Active' : 'Configure in Integrations'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSendActivityBroadcast} className="space-y-4 text-[15px]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Target Audience</label>
                <select
                  value={castTarget}
                  onChange={(e) => {
                    const next = e.target.value as
                      | 'all_learners'
                      | 'course_enrollees'
                      | 'cohort_group'
                      | 'programme_registrants';
                    setCastTarget(next);
                    if (next === 'cohort_group') {
                      setCastCat('cohort');
                      const ch = cohorts.find((c) => c.id === castCohortId) || cohorts[0];
                      if (ch) {
                        setCastCohortId(ch.id);
                        setCastTitle(`Cohort Session Starting Soon: ${ch.name}`);
                        setCastBody(
                          `Hello! Your cohort "${ch.name}" runs ${ch.startDate} to ${ch.endDate}. Log into AI Education Rwanda to join your session and complete today's task.`
                        );
                      }
                    } else if (next === 'programme_registrants') {
                      setCastCat('programme');
                      const pr = programmes.find((p) => p.id === castProgId) || programmes[0];
                      if (pr) {
                        setCastProgId(pr.id);
                        setCastTitle(`Live Event Reminder: ${pr.titleEn}`);
                        setCastBody(
                          `Reminder: "${pr.titleEn}" begins on ${pr.dateLabel} at ${pr.timeLabel} (${pr.timezone}). ${
                            pr.meetingUrl ? `Join here: ${pr.meetingUrl}` : `Location: ${pr.locationEn}`
                          }`
                        );
                      }
                    } else if (next === 'course_enrollees') {
                      setCastCat('cohort');
                      const cr = catalog.find((c) => c.id === castCourseId);
                      if (cr) {
                        setCastTitle(`Course Activity Reminder: ${cr.title.en}`);
                        setCastBody(
                          `It is time for your ${cr.title.en} study session today. Sign in to continue your lessons and keep your streak going.`
                        );
                      }
                    }
                  }}
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="course_enrollees">Active Course Enrollees</option>
                  <option value="cohort_group">Cohort Group</option>
                  <option value="programme_registrants">Event / Programme Registrants</option>
                  <option value="all_learners">All Registered Accounts</option>
                </select>
              </div>

              {castTarget === 'course_enrollees' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Course</label>
                  <select
                    value={castCourseId}
                    onChange={(e) => setCastCourseId(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.title.en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {castTarget === 'cohort_group' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Cohort</label>
                  <select
                    value={castCohortId || cohorts[0]?.id || ''}
                    onChange={(e) => setCastCohortId(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    {cohorts.length === 0 ? (
                      <option value="">No cohorts configured yet</option>
                    ) : (
                      cohorts.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.name} ({ch.startDate})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {castTarget === 'programme_registrants' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Programme / Event</label>
                  <select
                    value={castProgId || programmes[0]?.id || ''}
                    onChange={(e) => setCastProgId(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    {programmes.length === 0 ? (
                      <option value="">No programmes created yet</option>
                    ) : (
                      programmes.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.titleEn} ({pr.dateLabel})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Alert Category</label>
                <select
                  value={castCat}
                  onChange={(e) =>
                    setCastCat(e.target.value as 'course' | 'cohort' | 'programme' | 'system')
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="cohort">Course / Cohort Session</option>
                  <option value="course">New Lesson / Video Release</option>
                  <option value="programme">Event / Programme Schedule</option>
                  <option value="system">Platform Activity Notice</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              required
              value={castTitle}
              onChange={(e) => setCastTitle(e.target.value)}
              placeholder="Alert title (e.g. Live Cohort 2 Session Starts at 18:00 CAT)"
              className="w-full px-3.5 py-2 border border-black/15 rounded-lg"
            />
            <textarea
              rows={2}
              required
              value={castBody}
              onChange={(e) => setCastBody(e.target.value)}
              placeholder="Reminder details for learners (sent in-app + email + SMS)..."
              className="w-full px-3.5 py-2 border border-black/15 rounded-lg"
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5 text-[#14191F]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={castSendEmail}
                    onChange={(e) => setCastSendEmail(e.target.checked)}
                  />
                  <span>Send Email (respects learner opt-in)</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={castSendSms}
                    onChange={(e) => setCastSendSms(e.target.checked)}
                  />
                  <span>Send SMS (respects learner opt-in)</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={castBusy}
                className="px-5 py-2.5 font-medium text-white bg-[#007A38] rounded-lg hover:bg-[#00662F] disabled:opacity-50"
              >
                {castBusy ? 'Dispatching Alerts...' : 'Send Schedule Broadcast'}
              </button>
            </div>
            {castMsg && <p className="text-[15px] text-[#007A38] font-medium">{castMsg}</p>}
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              Publish Platform Announcement (EN / RW)
            </h2>
            <form onSubmit={handlePublishAnnouncement} className="space-y-3 text-[15px]">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={annTitleEn}
                  onChange={(e) => setAnnTitleEn(e.target.value)}
                  placeholder="Title (English)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={annTitleRw}
                  onChange={(e) => setAnnTitleRw(e.target.value)}
                  placeholder="Title (Kinyarwanda)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                required
                value={annBodyEn}
                onChange={(e) => setAnnBodyEn(e.target.value)}
                placeholder="Announcement body (English)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={2}
                value={annBodyRw}
                onChange={(e) => setAnnBodyRw(e.target.value)}
                placeholder="Announcement body (Kinyarwanda)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <div className="flex items-center justify-between gap-3">
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as 'all' | 'learners' | 'staff')}
                  className="px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="all">Audience: Everyone</option>
                  <option value="learners">Audience: Learners Only</option>
                  <option value="staff">Audience: Staff Only</option>
                </select>
                <button
                  type="submit"
                  disabled={annBusy}
                  className="px-4 py-2 font-medium text-white bg-[#14191F] rounded-lg"
                >
                  {annBusy ? 'Publishing...' : 'Publish Announcement'}
                </button>
              </div>
            </form>

            {annMsg && <p className="text-[15px] text-[#007A38] font-medium">{annMsg}</p>}

            <div className="pt-4 border-t border-black/[0.08] space-y-2">
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">
                Published Announcements ({announcements.length})
              </h3>
              {announcements.map((a) => (
                <div key={a.id} className="bg-[#F4F7FA] rounded-xl p-3 text-[15px]">
                  <p className="font-semibold text-[#14191F]">
                    {a.titleEn} ({a.audience})
                  </p>
                  <p className="text-[#5D5D66] mt-0.5">{a.bodyEn}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              Send Direct Learner Notification
            </h2>
            <form onSubmit={handleSendDirectNotification} className="space-y-3 text-[15px]">
              <select
                required
                value={notifUserId}
                onChange={(e) => setNotifUserId(e.target.value)}
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="">-- Select recipient --</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.email}){u.phoneNumber ? ` · ${u.phoneNumber}` : ''}
                  </option>
                ))}
              </select>
              <select
                value={notifCat}
                onChange={(e) =>
                  setNotifCat(
                    e.target.value as
                      | 'enrollment'
                      | 'course'
                      | 'payment'
                      | 'assessment'
                      | 'certificate'
                      | 'cohort'
                      | 'programme'
                      | 'support'
                      | 'system'
                  )
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="system">System Alert</option>
                <option value="course">Course & Video Lecture Update</option>
                <option value="cohort">Cohort / Course Schedule</option>
                <option value="programme">Programme / Live Event</option>
                <option value="enrollment">Enrollment Confirmation</option>
                <option value="payment">Payment Update</option>
                <option value="assessment">Assessment Feedback</option>
                <option value="certificate">Certificate Notice</option>
                <option value="support">Support Follow-Up</option>
              </select>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Notification title"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={3}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Notification message..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={notifSendEmail}
                    onChange={(e) => setNotifSendEmail(e.target.checked)}
                  />
                  <span>Also send Email</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={notifSendSms}
                    onChange={(e) => setNotifSendSms(e.target.checked)}
                  />
                  <span>Also send SMS</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={notifBusy}
                className="px-4 py-2 font-medium text-white bg-[#14191F] rounded-lg"
              >
                {notifBusy ? 'Sending...' : 'Send Notification'}
              </button>
            </form>
          </div>
        </div>

        {/* Editable Email Templates */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                Transactional Email Templates (EN / RW)
              </h2>
              <p className="text-[15px] text-[#5D5D66]">
                SMTP / Resend Gateway Status:{' '}
                <strong className={integrations.emailActive ? 'text-[#007A38]' : 'text-[#D97706]'}>
                  {integrations.emailActive ? 'Active' : 'Inactive (templates stored for launch readiness)'}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSaveEmailTemplate} className="lg:col-span-7 space-y-3 text-[15px]">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={tplKey}
                  onChange={(e) => {
                    const k = e.target.value;
                    setTplKey(k);
                    const found = emailTemplates.find((t) => t.templateKey === k);
                    if (found) {
                      setTplName(found.name);
                      setTplSubjectEn(found.subjectEn);
                      setTplSubjectRw(found.subjectRw);
                      setTplBodyEn(found.bodyEn);
                      setTplBodyRw(found.bodyRw);
                    }
                  }}
                  className="px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="enrollment_confirmed">enrollment_confirmed</option>
                  <option value="payment_pending">payment_pending</option>
                  <option value="payment_verified">payment_verified</option>
                  <option value="certificate_issued">certificate_issued</option>
                  <option value="support_reply">support_reply</option>
                </select>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template label"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={tplSubjectEn}
                  onChange={(e) => setTplSubjectEn(e.target.value)}
                  placeholder="Subject (English)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={tplSubjectRw}
                  onChange={(e) => setTplSubjectRw(e.target.value)}
                  placeholder="Subject (Kinyarwanda)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <textarea
                rows={3}
                required
                value={tplBodyEn}
                onChange={(e) => setTplBodyEn(e.target.value)}
                placeholder="Body (English)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={3}
                value={tplBodyRw}
                onChange={(e) => setTplBodyRw(e.target.value)}
                placeholder="Body (Kinyarwanda)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              {tplMsg && <p className="text-[#007A38] font-medium">{tplMsg}</p>}
              <button
                type="submit"
                disabled={tplBusy}
                className="px-4 py-2 font-medium text-white bg-[#14191F] rounded-lg"
              >
                {tplBusy ? 'Saving...' : 'Save Email Template'}
              </button>
            </form>

            <div className="lg:col-span-5 space-y-2 text-[15px]">
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">
                Saved Templates ({emailTemplates.length})
              </h3>
              {emailTemplates.length === 0 ? (
                <p className="text-[#5D5D66]">No custom templates saved yet.</p>
              ) : (
                emailTemplates.map((t) => (
                  <div key={t.id} className="bg-[#F4F7FA] border border-black/[0.06] rounded-xl p-3">
                    <p className="font-mono text-sm font-semibold text-[#007A38]">{t.templateKey}</p>
                    <p className="font-medium text-[#14191F]">{t.subjectEn}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SECTION: SUPPORT TICKETS (WITH TWO-WAY THREAD) & INQUIRIES
  // =========================================================================
  const filteredTickets = supportTickets.filter(
    (t) => ticketFilter === 'all' || t.status === ticketFilter
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
            Learner Support Tickets ({filteredTickets.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-[#EEF2F6] rounded-lg">
            {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTicketFilter(s)}
                className={`px-3 py-1.5 text-sm rounded-md capitalize ${
                  ticketFilter === s ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#5D5D66]'
                }`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {filteredTickets.length === 0 ? (
          <p className="text-[15px] text-[#5D5D66]">No support tickets in this view.</p>
        ) : (
          <div className="space-y-4">
            {filteredTickets.map((t) => {
              const msgs = ticketMessages.filter((m) => m.ticketId === t.id);
              return (
                <div
                  key={t.id}
                  className="border border-black/[0.08] rounded-xl p-4 space-y-3 text-[15px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-base text-[#14191F]">{t.subject}</span>
                      <p className="text-[#5D5D66]">
                        {t.userName} ({t.userEmail}) · {t.category} · Priority: {t.priority}
                      </p>
                    </div>
                    <span className="text-sm font-medium uppercase text-[#007A38]">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[#14191F] leading-relaxed">{t.description}</p>

                  {/* Conversation thread */}
                  {msgs.length > 0 && (
                    <div className="bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-3 space-y-2">
                      {msgs.map((m) => (
                        <div key={m.id} className="text-[15px]">
                          <span
                            className={`font-semibold ${
                              m.senderRole === 'staff' ? 'text-[#007A38]' : 'text-[#14191F]'
                            }`}
                          >
                            {m.senderName} ({m.senderRole}):
                          </span>{' '}
                          <span className="text-[#14191F]">{m.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Send message reply */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={ticketReplies[t.id] ?? ''}
                      onChange={(e) =>
                        setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Write a message reply to learner..."
                      className="flex-1 min-w-[200px] px-3 py-2 border border-black/15 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={replyBusyId === t.id}
                      onClick={() => handleSendTicketReply(t)}
                      className="px-3.5 py-2 bg-[#14191F] text-white rounded-lg"
                    >
                      {replyBusyId === t.id ? 'Sending...' : 'Send Reply'}
                    </button>
                  </div>

                  {/* Resolution status bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.06]">
                    <input
                      type="text"
                      value={ticketNotes[t.id] ?? t.resolutionNote ?? ''}
                      onChange={(e) =>
                        setTicketNotes((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Final resolution summary..."
                      className="flex-1 min-w-[180px] px-3 py-2 border border-black/15 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateTicket(t, 'in_progress')}
                      className="px-3 py-2 border border-black/15 rounded-lg"
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicket(t, 'resolved')}
                      className="px-3 py-2 bg-[#007A38] text-white rounded-lg"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicket(t, 'closed')}
                      className="px-3 py-2 border border-black/15 rounded-lg"
                    >
                      Close
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pagination?.supportTickets?.hasMore && onLoadMore && (
          <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between text-sm">
            <span className="text-[#5D5D66]">Showing {supportTickets.length} tickets</span>
            <button
              type="button"
              disabled={pagination.supportTickets.loadingMore}
              onClick={() => onLoadMore('supportTickets')}
              className="px-3 py-1.5 border border-black/15 rounded-lg hover:border-black/35 disabled:opacity-50"
            >
              {pagination.supportTickets.loadingMore ? 'Loading...' : 'Load More Tickets'}
            </button>
          </div>
        )}
      </div>

      <div className="lg:col-span-4 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
        <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
          Public Inquiries &amp; Waitlists ({inquiries.length})
        </h2>
        {inquiries.length === 0 ? (
          <p className="text-[15px] text-[#5D5D66]">No public inquiries submitted yet.</p>
        ) : (
          <div className="divide-y divide-black/[0.06]">
            {inquiries.map((inq) => (
              <div key={inq.id} className="py-3 text-[15px]">
                <p className="font-semibold text-[#14191F]">
                  {inq.name} · {inq.email}
                </p>
                <p className="text-sm font-medium text-[#007A38]">
                  {inq.type} · {inq.topic || inq.courseSlug}
                </p>
                {inq.message && <p className="text-[#5D5D66] mt-1">{inq.message}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
