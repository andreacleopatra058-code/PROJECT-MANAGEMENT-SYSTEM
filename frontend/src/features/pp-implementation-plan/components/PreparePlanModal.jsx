import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Dropdown, Form, Input, Select } from "antd";
import { MoreVertical } from "lucide-react";
import { FormModal } from "../../../components/ui/FormModal";
import { RegistrationModalShell } from "../../registration/components/RegistrationModalShell";
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewModalTable,
  ViewRemarksField,
} from "../../../components/ui/RegistrationViewParts";
import { ApprovedImplementationPlanView } from "../../shared/components/ApprovedImplementationPlanView";
import {
  buildPlanDocuments,
  buildPlanMinutes,
} from "../../implementation-plan/utils/planReviewUtils";
import { DocumentUploadField } from "../../../components/ui/DocumentUploadField";
import { withSerialNumberColumn } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { DateField } from "../../../components/ui/DateField";
import { formatDate } from "../../../utils/dates";
import {
  fetchAssignedPlanningProjects,
  fetchRegistrationUsers,
  fetchUserNameLookup,
} from "../api/ppPlanApi";
import { resolvePlannerId } from "../../shared/data/projects";
import {
  enrichPlanActivitiesWithUserNames,
  isUnresolvedResponsibleName,
  resolveUserDisplayName,
} from "../../shared/utils/projectMappers";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { useAuth } from "../../authentication/hooks/useAuth";
import {
  loadPpPlans,
  savePpPlanAsDraft,
  selectPpPlanMutationStatus,
  submitPpPlan,
} from "../store/ppPlanSlice";
import { notifyError, notifySuccess } from "../../../lib/alerts";
import { requestAuthenticatedDocumentView } from "../../../components/document-viewer/authenticatedDocumentViewer";

const LOCKED_STATUSES = ["Pending Review", "Submitted", "Approved"];

function createEmptyActivity() {
  return {
    id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: "",
    deliverable: "",
    startDate: "",
    endDate: "",
    responsibleUserId: null,
    responsible: null,
    isKeyDeliverable: false,
    documents: [],
  };
}

function isTemporaryActivityId(id) {
  return id == null || /^(temp-|pp-act-|new-)/.test(String(id));
}

function cloneActivities(activities = []) {
  return activities.map((activity) => ({ ...activity }));
}

function isActivityEmpty(activity) {
  return (
    !activity.name &&
    !activity.deliverable &&
    !activity.startDate &&
    !activity.endDate &&
    !activity.responsibleUserId &&
    !activity.responsible &&
    !activity.isKeyDeliverable &&
    !(activity.documents?.length > 0)
  );
}

function filledActivitiesOnly(activities) {
  return activities.filter((activity) => !isActivityEmpty(activity));
}

function validateActivitiesForSave(activities) {
  for (const activity of activities) {
    const label = activity.name?.trim() || "Untitled activity";

    if (!activity.name?.trim()) {
      return "Each activity must have a name before saving.";
    }
    if (!activity.deliverable?.trim()) {
      return `"${label}" is missing an expected deliverable.`;
    }
    if (!activity.startDate || !activity.endDate) {
      return `"${label}" must have planned start and end dates.`;
    }
    if (!activity.responsibleUserId && !activity.responsible) {
      return `"${label}" must have a responsible person selected.`;
    }
  }

  return "";
}

function mergeUserOptions(...lists) {
  const byId = new Map();

  for (const list of lists) {
    for (const user of list) {
      if (user?.id == null || !user?.name) continue;
      byId.set(String(user.id), { id: user.id, name: user.name });
    }
  }

  return [...byId.values()].sort((a, b) =>
    String(a.name).localeCompare(String(b.name)),
  );
}

function enrichActivityWithResponsible(values, userOptions, userLookup) {
  const member = userOptions.find(
    (item) => String(item.id) === String(values.responsibleUserId),
  );

  const resolvedName =
    member?.name ??
    resolveUserDisplayName(values.responsibleUserId, userLookup) ??
    (isUnresolvedResponsibleName(values.responsible, values.responsibleUserId)
      ? null
      : values.responsible);

  return {
    ...values,
    responsibleUserId: values.responsibleUserId ?? null,
    responsible: resolvedName ?? null,
  };
}

function buildResponsiblePersonOptions(allUsers, activities, userLookup) {
  const byId = new Map(allUsers.map((user) => [String(user.id), user]));

  for (const activity of activities) {
    const userId = activity.responsibleUserId;
    if (userId == null || byId.has(String(userId))) continue;

    byId.set(String(userId), {
      id: userId,
      name: resolveUserDisplayName(userId, userLookup) ?? `User ${userId}`,
    });
  }

  return [...byId.values()].sort((a, b) =>
    String(a.name).localeCompare(String(b.name)),
  );
}

function formatResponsiblePerson(activity, userLookup) {
  if (
    activity?.responsible &&
    !isUnresolvedResponsibleName(
      activity.responsible,
      activity.responsibleUserId,
    )
  ) {
    return activity.responsible;
  }

  return resolveUserDisplayName(activity?.responsibleUserId, userLookup) || "—";
}

function ActivityDetailModal({
  open,
  title,
  activity,
  readOnly,
  responsibleOptions,
  userLookup,
  usersLoading,
  onCancel,
  onSubmit,
}) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open && activity) {
      form.setFieldsValue({
        name: activity.name ?? "",
        deliverable: activity.deliverable ?? "",
        startDate: activity.startDate ?? "",
        endDate: activity.endDate ?? "",
        responsibleUserId: activity.responsibleUserId ?? null,
        isKeyDeliverable: Boolean(activity.isKeyDeliverable),
        documents: activity.documents ?? [],
      });
      return;
    }

    if (open) {
      form.resetFields();
    }
  }, [open, activity, form]);

  const handleSubmit = async () => {
    if (readOnly) {
      onCancel();
      return;
    }

    try {
      const values = await form.validateFields();
      onSubmit(
        enrichActivityWithResponsible(
          { ...activity, ...values },
          responsibleOptions,
          userLookup,
        ),
      );
      form.resetFields();
    } catch {
      // Validation errors are shown on the form.
    }
  };

  return (
    <FormModal
      open={open}
      title={title}
      width={560}
      onCancel={onCancel}
      cancelLabel={readOnly ? "Close" : "Cancel"}
      primaryAction={
        readOnly
          ? undefined
          : {
              label: title.includes("Add") ? "Add Activity" : "Save Changes",
              onClick: handleSubmit,
            }
      }
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="Activity Name"
          rules={readOnly ? [] : [{ required: true, message: "Required" }]}
        >
          {readOnly ? (
            <span className="text-sm text-ink">{activity?.name || "—"}</span>
          ) : (
            <Input placeholder="Activity name" />
          )}
        </Form.Item>
        <Form.Item
          name="deliverable"
          label="Expected Deliverable"
          rules={readOnly ? [] : [{ required: true, message: "Required" }]}
        >
          {readOnly ? (
            <span className="text-sm text-ink">
              {activity?.deliverable || "—"}
            </span>
          ) : (
            <Input placeholder="Expected deliverable" />
          )}
        </Form.Item>
        <Form.Item
          name="startDate"
          label="Planned Start Date"
          rules={readOnly ? [] : [{ required: true, message: "Required" }]}
        >
          {readOnly ? (
            <span className="text-sm text-ink">
              {formatDate(activity?.startDate)}
            </span>
          ) : (
            <DateField />
          )}
        </Form.Item>
        <Form.Item
          name="endDate"
          label="Planned End Date"
          dependencies={["startDate"]}
          rules={
            readOnly
              ? []
              : [
                  { required: true, message: "Required" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (
                        !value ||
                        !getFieldValue("startDate") ||
                        value >= getFieldValue("startDate")
                      ) {
                        return Promise.resolve();
                      }
                      return Promise.reject(
                        new Error(
                          "Planned End Date Cannot Be Earlier Than Planned Start Date.",
                        ),
                      );
                    },
                  }),
                ]
          }
        >
          {readOnly ? (
            <span className="text-sm text-ink">
              {formatDate(activity?.endDate)}
            </span>
          ) : (
            <DateField />
          )}
        </Form.Item>
        <Form.Item
          name="isKeyDeliverable"
          label="Key Deliverable"
          rules={readOnly ? [] : [{ required: true, message: "Required" }]}
        >
          {readOnly ? (
            <span className="text-sm text-ink">
              {activity?.isKeyDeliverable ? "Yes" : "No"}
            </span>
          ) : (
            <Select
              options={[
                { label: "Yes", value: true },
                { label: "No", value: false },
              ]}
            />
          )}
        </Form.Item>
        <Form.Item name="documents">
          <DocumentUploadField
            readOnly={readOnly}
            multiple
            label="Deliverable Documents"
            acceptedExtensions={[".pdf"]}
          />
        </Form.Item>
        <Form.Item
          name="responsibleUserId"
          label="Responsible Person"
          rules={readOnly ? [] : [{ required: true, message: "Required" }]}
        >
          {readOnly ? (
            <span className="text-sm text-ink">
              {formatResponsiblePerson(activity, userLookup)}
            </span>
          ) : (
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={
                usersLoading
                  ? "Loading users..."
                  : responsibleOptions.length
                    ? "Select responsible person"
                    : "No users available"
              }
              loading={usersLoading}
              disabled={usersLoading || !responsibleOptions.length}
              options={responsibleOptions.map((member) => ({
                label: member.name,
                value: member.id,
              }))}
            />
          )}
        </Form.Item>
      </Form>
    </FormModal>
  );
}

export function PreparePlanModal({
  open,
  plans = [],
  initialPlan = null,
  readOnly: readOnlyProp = false,
  onClose,
}) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const mutationStatus = useAppSelector(selectPpPlanMutationStatus);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [activities, setActivities] = useState([]);
  const [deletedActivityIds, setDeletedActivityIds] = useState([]);
  const [planDocuments, setPlanDocuments] = useState([]);
  const [remarks, setRemarks] = useState("");
  const [responsibleUsers, setResponsibleUsers] = useState([]);
  const [userLookup, setUserLookup] = useState(() => new Map());
  const [usersLoading, setUsersLoading] = useState(false);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [assignedProjectsLoading, setAssignedProjectsLoading] = useState(false);
  const [activityModal, setActivityModal] = useState({
    open: false,
    mode: "add",
    activity: null,
  });

  const selectedPlan = useMemo(
    () =>
      plans.find(
        (plan) => String(plan.projectId) === String(selectedProjectId),
      ) ?? null,
    [plans, selectedProjectId],
  );

  const isReadOnly =
    readOnlyProp ||
    (selectedPlan ? LOCKED_STATUSES.includes(selectedPlan.status) : false);

  const selectedProjectMeta = useMemo(() => {
    if (selectedPlan) return selectedPlan;
    if (!selectedProjectId) return null;
    return (
      assignedProjects.find(
        (project) => String(project.id) === String(selectedProjectId),
      ) ?? null
    );
  }, [selectedPlan, selectedProjectId, assignedProjects]);

  const activeProjectId = selectedPlan?.projectId ?? selectedProjectId;

  const projectSelectOptions = useMemo(() => {
    const available = [];
    const seenIds = new Set();

    if (initialPlan) {
      available.push({
        label: initialPlan.projectName,
        value: initialPlan.projectId,
      });
      seenIds.add(String(initialPlan.projectId));
    }

    // Only include assigned projects that don't have any plan yet
    const projectIdsWithPlans = new Set(plans.map((p) => String(p.projectId)));

    for (const project of assignedProjects) {
      const projectId = String(project.id ?? project.projectId);
      if (!seenIds.has(projectId) && !projectIdsWithPlans.has(projectId)) {
        available.push({
          label: project.projectName,
          value: project.id ?? project.projectId,
        });
        seenIds.add(projectId);
      }
    }

    return available;
  }, [plans, initialPlan, assignedProjects]);

  const displayCategory = selectedProjectMeta?.category ?? "—";
  const displayProjectType = selectedProjectMeta?.projectType ?? "—";
  const canEdit = !isReadOnly;

  useEffect(() => {
    if (!open) {
      setSelectedProjectId(null);
      setActivities([]);
      setDeletedActivityIds([]);
      setPlanDocuments([]);
      setRemarks("");
      setActivityModal({ open: false, mode: "add", activity: null });
      return;
    }

    setSelectedProjectId(initialPlan?.projectId ?? null);
  }, [open, initialPlan?.projectId]);

  useEffect(() => {
    if (!open || !selectedPlan) {
      if (!selectedProjectId) {
        setActivities([]);
        setDeletedActivityIds([]);
        setPlanDocuments([]);
        setRemarks("");
      }
      return;
    }

    setActivities(
      filledActivitiesOnly(cloneActivities(selectedPlan.activities)),
    );
    setDeletedActivityIds([]);
    setPlanDocuments((selectedPlan.documents ?? []).map((doc) => ({ ...doc })));
    // Clear remarks for returned status
    if (
      selectedPlan.status === "Returned" ||
      initialPlan?.status === "Returned"
    ) {
      setRemarks("");
    } else {
      setRemarks(selectedPlan.remarks ?? "");
    }
  }, [open, selectedPlan, selectedProjectId, initialPlan?.status]);

  useEffect(() => {
    if (!open || !userLookup.size || !activities.length) return;
    setActivities((prev) =>
      enrichPlanActivitiesWithUserNames(prev, userLookup),
    );
  }, [open, userLookup, activities.length]);

  const filledActivities = useMemo(
    () => filledActivitiesOnly(activities),
    [activities],
  );

  const responsibleOptions = useMemo(
    () =>
      buildResponsiblePersonOptions(
        responsibleUsers,
        filledActivities,
        userLookup,
      ),
    [responsibleUsers, filledActivities, userLookup],
  );

  useEffect(() => {
    if (!open) {
      setAssignedProjects([]);
      return undefined;
    }

    const plannerId = resolvePlannerId(user);
    if (!plannerId) {
      setAssignedProjects([]);
      return undefined;
    }

    let cancelled = false;

    async function loadAssignedProjects() {
      setAssignedProjectsLoading(true);
      try {
        const projects = await fetchAssignedPlanningProjects(plannerId);
        if (!cancelled) setAssignedProjects(projects);
      } catch {
        if (!cancelled) setAssignedProjects([]);
      } finally {
        if (!cancelled) setAssignedProjectsLoading(false);
      }
    }

    loadAssignedProjects();

    return () => {
      cancelled = true;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open) {
      setResponsibleUsers([]);
      setUserLookup(new Map());
      return undefined;
    }

    let cancelled = false;

    async function loadUsers() {
      setUsersLoading(true);

      try {
        const [lookup, users] = await Promise.all([
          fetchUserNameLookup(),
          fetchRegistrationUsers(),
        ]);

        if (cancelled) return;

        setUserLookup(lookup);
        setResponsibleUsers(
          mergeUserOptions(users.teamMembers, users.planners),
        );
      } catch {
        if (!cancelled) {
          setResponsibleUsers([]);
          setUserLookup(new Map());
        }
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    }

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, [open]);

  const canSubmit = Boolean(activeProjectId) && filledActivities.length > 0;

  const refreshPlans = async () => {
    const plannerId = resolvePlannerId(user);
    if (plannerId) {
      await dispatch(loadPpPlans(plannerId));
    }
  };

  const buildSavePayload = () => ({
    activities: filledActivities,
    documents: planDocuments,
    remarks,
    deletedActivityIds,
  });

  const handleSaveDraft = async () => {
    if (!activeProjectId) {
      notifyError("Please select a project before saving.");
      return;
    }

    const validationError = validateActivitiesForSave(filledActivities);
    if (validationError) {
      notifyError(validationError);
      return;
    }

    const hasNewDeliverableDocuments = filledActivities.some((activity) =>
      (activity.documents ?? []).some((document) => document?.file),
    );
    if (hasNewDeliverableDocuments && !remarks.trim()) {
      notifyError(
        "Remarks are required when uploading activity deliverable documents.",
      );
      return;
    }

    try {
      await dispatch(
        savePpPlanAsDraft({
          planId: activeProjectId,
          ...buildSavePayload(),
        }),
      ).unwrap();
      await refreshPlans();
      notifySuccess(
        filledActivities.length
          ? "Plan Saved As Draft."
          : "Plan Draft Saved. Add activities when ready.",
      );
      onClose();
    } catch (error) {
      const errorMessage =
        typeof error === "string"
          ? error
          : error?.message || "Failed To Save Plan.";
      notifyError(errorMessage);
    }
  };

  const handleSubmit = async () => {
    if (!activeProjectId || !canSubmit) return;

    const validationError = validateActivitiesForSave(filledActivities);
    if (validationError) {
      notifyError(validationError);
      return;
    }

    if (!remarks.trim()) {
      notifyError("Remarks are required when submitting the plan.");
      return;
    }

    try {
      await dispatch(
        submitPpPlan({
          planId: activeProjectId,
          ...buildSavePayload(),
        }),
      ).unwrap();
      await refreshPlans();
      notifySuccess("Plan Submitted For Review.");
      onClose();
    } catch (error) {
      const errorMessage =
        typeof error === "string"
          ? error
          : error?.message || "Failed To Submit Plan.";
      notifyError(errorMessage);
    }
  };

  const handleAddActivity = (values) => {
    setActivities((prev) => [...prev, { ...createEmptyActivity(), ...values }]);
    setActivityModal({ open: false, mode: "add", activity: null });
  };

  const handleEditActivity = (values) => {
    setActivities((prev) =>
      prev.map((item) =>
        item.id === values.id ? { ...item, ...values } : item,
      ),
    );
    setActivityModal({ open: false, mode: "add", activity: null });
  };

  const removeActivity = (id) => {
    setActivities((prev) => prev.filter((item) => item.id !== id));
    if (!isTemporaryActivityId(id)) {
      setDeletedActivityIds((prev) =>
        prev.includes(id) ? prev : [...prev, id],
      );
    }
  };

  const activityModalTitle =
    activityModal.mode === "view"
      ? "View Activity"
      : activityModal.mode === "edit"
        ? "Edit Activity"
        : "Add Activity";

  const activityColumns = withSerialNumberColumn([
    {
      title: "Activity Name",
      dataIndex: "name",
      key: "name",
      ellipsis: { showTitle: true },
      render: (value) => value || "—",
    },
    {
      title: "Expected Deliverable",
      dataIndex: "deliverable",
      key: "deliverable",
      ellipsis: { showTitle: true },
      render: (value) => value || "—",
    },
    {
      title: "Planned Start Date",
      dataIndex: "startDate",
      key: "startDate",
      width: 150,
      render: (value) => formatDate(value),
    },
    {
      title: "Planned End Date",
      dataIndex: "endDate",
      key: "endDate",
      width: 150,
      render: (value) => formatDate(value),
    },
    {
      title: "Key Deliverable",
      dataIndex: "isKeyDeliverable",
      key: "isKeyDeliverable",
      width: 130,
      render: (value) => (value ? "Yes" : "No"),
    },
    {
      title: "Responsible Person",
      dataIndex: "responsible",
      key: "responsible",
      ellipsis: { showTitle: true },
      render: (_, record) => formatResponsiblePerson(record, userLookup),
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      align: "center",
      fixed: "right",
      ellipsis: false,
      className: "data-table-actions",
      render: (_, record) => {
        const menuItems = [
          {
            key: "view",
            label: "View Activity",
            onClick: () =>
              setActivityModal({ open: true, mode: "view", activity: record }),
          },
        ];

        if (!isReadOnly) {
          menuItems.push(
            {
              key: "edit",
              label: "Update Activity",
              onClick: () =>
                setActivityModal({
                  open: true,
                  mode: "edit",
                  activity: record,
                }),
            },
            {
              key: "delete",
              label: "Delete Activity",
              danger: true,
              onClick: () => removeActivity(record.id),
            },
          );
        }

        return (
          <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-paper hover:text-ink"
              aria-label="Activity actions"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </Dropdown>
        );
      },
    },
  ]);

  const readOnlyActivityColumns = withSerialNumberColumn([
    {
      title: "Activity Name",
      dataIndex: "name",
      key: "name",
      ellipsis: { showTitle: true },
      render: (value) => value || "—",
    },
    {
      title: "Expected Deliverable",
      dataIndex: "deliverable",
      key: "deliverable",
      ellipsis: { showTitle: true },
      render: (value) => value || "—",
    },
    {
      title: "Planned Start Date",
      dataIndex: "startDate",
      key: "startDate",
      width: 150,
      render: (value) => formatDate(value),
    },
    {
      title: "Planned End Date",
      dataIndex: "endDate",
      key: "endDate",
      width: 150,
      render: (value) => formatDate(value),
    },
    {
      title: "Key Deliverable",
      dataIndex: "isKeyDeliverable",
      key: "isKeyDeliverable",
      width: 130,
      render: (value) => (value ? "Yes" : "No"),
    },
    {
      title: "Responsible Person",
      dataIndex: "responsible",
      key: "responsible",
      ellipsis: { showTitle: true },
      render: (_, record) => formatResponsiblePerson(record, userLookup),
    },
    {
      title: "Actions",
      key: "actions",
      width: 80,
      align: "center",
      fixed: "right",
      render: (_, record) => (
        <Button
          size="small"
          type="primary"
          onClick={() =>
            setActivityModal({ open: true, mode: "view", activity: record })
          }
        >
          View
        </Button>
      ),
    },
  ]);

  const isReturnedView =
    open &&
    (initialPlan?.status === "Returned" || selectedPlan?.status === "Returned");
  const isApprovedView = open && selectedPlan?.status === "Approved";
  const isPendingReviewView =
    open &&
    (selectedPlan?.status === "Pending Review" ||
      selectedPlan?.status === "Submitted");

  const returnedMinutes = useMemo(() => {
    const planInfo = selectedPlan ?? initialPlan;
    if (!planInfo?.projectId) return [];
    return buildPlanMinutes(planInfo.projectId, {
      ...planInfo,
      status: "Returned",
      plannerRemarks: planInfo.plannerRemarks ?? planInfo.remarks,
      remarksHistory: planInfo.remarksHistory,
    });
  }, [selectedPlan, initialPlan]);

  const pendingReviewMinutes = useMemo(() => {
    const planInfo = selectedPlan ?? initialPlan;
    if (!planInfo?.projectId) return [];
    return buildPlanMinutes(planInfo.projectId, {
      ...planInfo,
      status: "Pending Review",
      dateSubmitted: planInfo.dateSubmitted ?? planInfo.lastUpdated,
      plannerRemarks: planInfo.plannerRemarks ?? planInfo.remarks,
      remarksHistory: planInfo.remarksHistory,
    });
  }, [selectedPlan, initialPlan]);

  const handleViewDocument = (document) => {
    if (!document.downloadPath) {
      notifyError("Document download path is unavailable.");
      return;
    }
    requestAuthenticatedDocumentView({
      url: document.downloadPath,
      fileName: document.fileName ?? document.name,
      title: document.name ?? "Document",
    });
  };

  if (isReturnedView && (selectedPlan || initialPlan)) {
    const planInfo = selectedPlan ?? initialPlan;
    return (
      <>
        <RegistrationModalShell
          open={open}
          title="Prepare Implementation Plan"
          width="95vw"
          bodyClassName="registration-modal-view-body"
          onCancel={onClose}
          loading={mutationStatus === "loading"}
          cancelLabel="Close"
          primaryAction={{
            label: "Submit",
            onClick: handleSubmit,
            disabled: !canSubmit,
          }}
          secondaryActions={[
            {
              label: "Draft",
              onClick: handleSaveDraft,
            },
          ]}
        >
          <RegistrationViewLayout
            minutes={returnedMinutes}
            details={
              <>
                <DetailGroup title="Plan Information" status="Returned">
                  <DetailRow label="Project Name">
                    <span className="font-medium text-[var(--color-maroon)]">
                      {planInfo.projectName}
                    </span>
                  </DetailRow>
                  <DetailRow label="Category">
                    <span>{displayCategory}</span>
                  </DetailRow>
                  <DetailRow label="Project Type">
                    <span>{displayProjectType}</span>
                  </DetailRow>
                  <DetailRow label="Date Submitted">
                    <span>
                      {formatDate(
                        planInfo.dateSubmitted ?? planInfo.lastUpdated,
                      )}
                    </span>
                  </DetailRow>
                  <DetailRow label="Last Updated">
                    <span>
                      {formatDate(
                        planInfo.lastUpdated ?? planInfo.dateSubmitted,
                      )}
                    </span>
                  </DetailRow>
                </DetailGroup>

                <DetailGroup title="Activities">
                  <div className="mb-3 flex justify-end">
                    <Button
                      type="primary"
                      onClick={() =>
                        setActivityModal({
                          open: true,
                          mode: "add",
                          activity: null,
                        })
                      }
                    >
                      Add Activity
                    </Button>
                  </div>
                  <ViewModalTable
                    rowKey="id"
                    columns={activityColumns}
                    data={filledActivities}
                    emptyText="No activities added yet."
                  />
                </DetailGroup>

                <DetailGroup title="Documents">
                  <DocumentUploadField
                    value={planDocuments}
                    onChange={setPlanDocuments}
                    readOnly={false}
                    multiple
                  />
                </DetailGroup>
              </>
            }
            remarks={
              <ViewRemarksField
                value={remarks}
                onChange={setRemarks}
                required={false}
                placeholder="Add remarks about the fixes made"
              />
            }
          />
        </RegistrationModalShell>

        <ActivityDetailModal
          open={activityModal.open}
          title={activityModalTitle}
          activity={activityModal.activity}
          readOnly={activityModal.mode === "view"}
          responsibleOptions={responsibleOptions}
          userLookup={userLookup}
          usersLoading={usersLoading}
          onCancel={() =>
            setActivityModal({ open: false, mode: "add", activity: null })
          }
          onSubmit={(values) => {
            if (activityModal.mode === "edit") {
              handleEditActivity(values);
              return;
            }
            handleAddActivity(values);
          }}
        />
      </>
    );
  }

  if (isApprovedView) {
    return (
      <>
        <RegistrationModalShell
          open={open}
          title="View Implementation Plan"
          width="95vw"
          bodyClassName="registration-modal-view-body"
          onCancel={onClose}
          loading={mutationStatus === "loading"}
          showCancelAction
          cancelLabel="Close"
        >
          <ApprovedImplementationPlanView
            plan={{
              ...selectedPlan,
              submittedBy: user?.name ?? selectedPlan.submittedBy,
            }}
            plannerRemarks={remarks}
            onViewDocument={handleViewDocument}
          />
        </RegistrationModalShell>

        <ActivityDetailModal
          open={activityModal.open}
          title={activityModalTitle}
          activity={activityModal.activity}
          readOnly={activityModal.mode === "view"}
          responsibleOptions={responsibleOptions}
          userLookup={userLookup}
          usersLoading={usersLoading}
          onCancel={() =>
            setActivityModal({ open: false, mode: "add", activity: null })
          }
          onSubmit={(values) => {
            if (activityModal.mode === "edit") {
              handleEditActivity(values);
              return;
            }
            handleAddActivity(values);
          }}
        />
      </>
    );
  }

  if (isPendingReviewView && (selectedPlan || initialPlan)) {
    const planInfo = selectedPlan ?? initialPlan;
    return (
      <>
        <RegistrationModalShell
          open={open}
          title="View Implementation Plan"
          width="95vw"
          bodyClassName="registration-modal-view-body"
          onCancel={onClose}
          loading={mutationStatus === "loading"}
          showCancelAction
          cancelLabel="Close"
        >
          <RegistrationViewLayout
            minutes={pendingReviewMinutes}
            documents={buildPlanDocuments(planInfo)}
            onViewDocument={handleViewDocument}
            details={
              <>
                <DetailGroup title="Plan Information" status="Pending Review">
                  <DetailRow label="Project Name">
                    <span className="font-medium text-[var(--color-maroon)]">
                      {planInfo.projectName}
                    </span>
                  </DetailRow>
                  <DetailRow label="Category">
                    <span className="status-badge status-blue">
                      {displayCategory}
                    </span>
                  </DetailRow>
                  <DetailRow label="Project Type">
                    <span>{displayProjectType}</span>
                  </DetailRow>
                  <DetailRow label="Date Submitted">
                    <span>
                      {formatDate(
                        planInfo.dateSubmitted ?? planInfo.lastUpdated,
                      )}
                    </span>
                  </DetailRow>
                  <DetailRow label="Last Updated">
                    <span>
                      {formatDate(
                        planInfo.lastUpdated ?? planInfo.dateSubmitted,
                      )}
                    </span>
                  </DetailRow>
                </DetailGroup>

                <DetailGroup title="Activities">
                  <ViewModalTable
                    rowKey="id"
                    columns={readOnlyActivityColumns}
                    data={filledActivities}
                    emptyText="No activities added."
                  />
                </DetailGroup>
              </>
            }
          />
        </RegistrationModalShell>

        <ActivityDetailModal
          open={activityModal.open}
          title={activityModalTitle}
          activity={activityModal.activity}
          readOnly
          responsibleOptions={responsibleOptions}
          userLookup={userLookup}
          usersLoading={usersLoading}
          onCancel={() =>
            setActivityModal({ open: false, mode: "add", activity: null })
          }
        />
      </>
    );
  }

  return (
    <>
      <FormModal
        open={open}
        title="Prepare Implementation Plan"
        width={1200}
        loading={mutationStatus === "loading"}
        cancelLabel="Close"
        onCancel={onClose}
        primaryAction={
          isReadOnly
            ? undefined
            : {
                label: "Submit",
                onClick: handleSubmit,
                disabled: !canSubmit,
                tooltip: !canSubmit
                  ? "Select a project and add at least one activity before submitting"
                  : undefined,
              }
        }
        secondaryActions={
          isReadOnly
            ? []
            : [
                {
                  label: "Draft",
                  onClick: handleSaveDraft,
                  disabled: !selectedProjectId,
                },
              ]
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                Project
              </label>
              {selectedPlan ? (
                <p className="m-0 text-sm text-ink">
                  {selectedPlan.projectName}
                </p>
              ) : (
                <Select
                  className="w-full"
                  placeholder={
                    assignedProjectsLoading
                      ? "Loading assigned projects..."
                      : projectSelectOptions.length
                        ? "Select assigned project"
                        : "No assigned projects available"
                  }
                  value={selectedProjectId}
                  onChange={setSelectedProjectId}
                  disabled={
                    (isReadOnly && Boolean(initialPlan)) ||
                    assignedProjectsLoading
                  }
                  loading={assignedProjectsLoading}
                  options={projectSelectOptions}
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                Project Category
              </label>
              <p className="m-0 text-sm text-ink">
                {displayCategory !== "—" ? (
                  <span className="status-badge status-blue">
                    {displayCategory}
                  </span>
                ) : (
                  "—"
                )}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                Project Type
              </label>
              <p className="m-0 text-sm text-ink">{displayProjectType}</p>
            </div>
          </div>

          {selectedPlan?.status === "Returned" &&
            selectedPlan.reviewComments &&
            !isReturnedView && (
              <Alert
                type="warning"
                showIcon
                message="Plan Returned By PR"
                description={selectedPlan.reviewComments}
                className="shrink-0"
              />
            )}

          {isReadOnly && selectedPlan && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-ink-muted">Plan Status:</span>
              <StatusBadge status={selectedPlan.status} />
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="m-0 text-sm font-bold tracking-wider text-ink-muted">
                Activities
              </h3>
              {canEdit && (
                <Button
                  type="primary"
                  onClick={() =>
                    setActivityModal({
                      open: true,
                      mode: "add",
                      activity: null,
                    })
                  }
                  disabled={!selectedProjectId}
                >
                  Add Activity
                </Button>
              )}
            </div>

            <ViewModalTable
              rowKey="id"
              columns={activityColumns}
              data={filledActivities}
              emptyText="No activities added yet."
            />
          </div>

          <DocumentUploadField
            value={planDocuments}
            onChange={setPlanDocuments}
            readOnly={!canEdit}
            multiple
            disabled={!selectedProjectId}
          />

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Remarks
            </label>
            <Input.TextArea
              className="max-w-2xl"
              rows={3}
              placeholder="Optional notes about this implementation plan"
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              disabled={!selectedProjectId}
            />
          </div>
        </div>
      </FormModal>

      <ActivityDetailModal
        open={activityModal.open}
        title={activityModalTitle}
        activity={activityModal.activity}
        readOnly={activityModal.mode === "view"}
        responsibleOptions={responsibleOptions}
        userLookup={userLookup}
        usersLoading={usersLoading}
        onCancel={() =>
          setActivityModal({ open: false, mode: "add", activity: null })
        }
        onSubmit={(values) => {
          if (activityModal.mode === "edit") {
            handleEditActivity(values);
            return;
          }
          handleAddActivity(values);
        }}
      />
    </>
  );
}

export default PreparePlanModal;
