import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Segmented,
  Select,
  Switch,
  Upload,
} from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { DocumentViewerModal } from '../../../components/document-viewer/DocumentViewerModal';
import { RegistrationModalShell } from './RegistrationModalShell';
import {
  fetchAnnualPlans,
  fetchCategoryActivities,
  fetchRegistrationUsers,
} from '../api/registrationApi';
import { validateMinuteRemarks } from '../../../utils/validateRemarks';
import { formatAnnualPlanLabel } from '../utils/registrationMappers';

const { TextArea } = Input;

const CATEGORY_OPTIONS = [
  { label: 'System', value: 'System' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Security', value: 'Security' },
];

const PROJECT_TYPE_OPTIONS = [
  { label: 'New Implementation', value: 'New Implementation' },
  { label: 'Review/Enhancement', value: 'Review/Enhancement' },
];

const DOCUMENT_FIELDS = [
  { name: 'conceptNote', label: 'Approved Concept Note', required: true },
  { name: 'egaLetter', label: 'e-Government Authority Letter', required: true },
  { name: 'feasibilityStudy', label: 'Feasibility Study', required: false },
  { name: 'otherDocuments', label: 'Other Documents', required: false },
];

const PDF_UPLOAD_PROPS = {
  accept: '.pdf,application/pdf',
  maxCount: 1,
  beforeUpload: () => false,
  listType: 'text',
  showUploadList: { showPreviewIcon: true, showRemoveIcon: true },
};

function normFile(e) {
  if (Array.isArray(e)) return e;
  return e?.fileList ?? [];
}

function fileMetaToList(meta) {
  if (!meta) return [];
  return [{ uid: meta.uid ?? '-1', name: meta.name, status: 'done', size: meta.size }];
}

function uploadListToMeta(fileList) {
  if (!fileList?.length) return null;
  const file = fileList[0];
  const origin = file.originFileObj ?? file;
  const resolved = origin instanceof File ? origin : file;

  return {
    name: resolved.name ?? file.name,
    size: resolved.size ?? file.size,
    type: resolved.type ?? file.type,
    file: origin instanceof File ? origin : null,
  };
}

function FormSection({ title, children }) {
  return (
    <section>
      <h3 className="registration-form-title mb-4">{title}</h3>
      {children}
    </section>
  );
}

export function CreateRegistrationModal({
  open,
  onCancel,
  onSubmit,
  loading,
  initialRecord = null,
}) {
  const [form] = Form.useForm();
  const [preview, setPreview] = useState({ open: false, url: null, title: '' });
  const [annualPlans, setAnnualPlans] = useState([]);
  const [activities, setActivities] = useState([]);
  const [planners, setPlanners] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError] = useState(null);

  const useManualActivity = Form.useWatch('useManualActivity', form);
  const category = Form.useWatch('category', form);
  const assignedPlannerId = Form.useWatch('assignedPlannerId', form);
  const conceptNote = Form.useWatch('conceptNote', form);
  const egaLetter = Form.useWatch('egaLetter', form);

  useEffect(() => {
    if (!open) {
      form.resetFields();
      return;
    }

    if (initialRecord) {
      form.setFieldsValue({
        annualPlanReference:
          initialRecord.annualPlanReference ?? initialRecord.reference ?? null,
        projectType: initialRecord.projectType ?? 'New Implementation',
        category: initialRecord.category ?? 'System',
        planActivityId: initialRecord.planActivityId ?? null,
        activity: initialRecord.activity ?? null,
        manualActivity: initialRecord.manualActivity ?? '',
        useManualActivity: Boolean(initialRecord.useManualActivity ?? initialRecord.manualActivity),
        projectName: initialRecord.projectName ?? '',
        description: initialRecord.description ?? '',
        budget: initialRecord.budget ?? null,
        teamMemberIds: initialRecord.teamMemberIds ?? [],
        assignedPlannerId: initialRecord.assignedPlannerId ?? null,
        remarks: initialRecord.remarks ?? '',
        conceptNote: fileMetaToList(initialRecord.conceptNote),
        egaLetter: fileMetaToList(initialRecord.egaLetter),
        feasibilityStudy: fileMetaToList(initialRecord.feasibilityStudy),
      });
      return;
    }

    form.setFieldsValue({
      projectType: 'New Implementation',
      category: 'System',
      useManualActivity: false,
      teamMemberIds: [],
    });
  }, [open, initialRecord, form]);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;

    async function loadResources() {
      setResourcesLoading(true);
      setResourcesError(null);

      const plansPromise = fetchAnnualPlans()
        .then((plans) => {
          if (!cancelled) setAnnualPlans(plans);
        })
        .catch((error) => {
          if (!cancelled) {
            setResourcesError(error.message || 'Failed to load DICT annual plans.');
          }
        });

      const usersPromise = fetchRegistrationUsers()
        .then((users) => {
          if (!cancelled) {
            setPlanners(users.planners);
            setTeamMembers(users.teamMembers);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPlanners([]);
            setTeamMembers([]);
          }
        });

      await Promise.all([plansPromise, usersPromise]);

      if (!cancelled) {
        setResourcesLoading(false);
      }
    }

    loadResources();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !category) {
      setActivities([]);
      return undefined;
    }

    let cancelled = false;

    async function loadActivities() {
      try {
        const nextActivities = await fetchCategoryActivities(category);
        if (!cancelled) {
          setActivities(nextActivities);
        }
      } catch {
        if (!cancelled) {
          setActivities([]);
        }
      }
    }

    loadActivities();
    return () => {
      cancelled = true;
    };
  }, [open, category]);

  useEffect(() => {
    return () => {
      if (preview.url?.startsWith('blob:')) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview.url]);

  const activityOptions = useMemo(
    () =>
      activities.map((activity) => ({
        label: activity.label,
        value: activity.id,
      })),
    [activities]
  );

  const selectedPlanner = planners.find(
    (planner) => String(planner.id) === String(assignedPlannerId)
  );
  const hasExistingDoc = (key) =>
    Boolean(initialRecord?.[key]?.name || initialRecord?.[key]?.documentId);
  const documentsComplete =
    (conceptNote?.length > 0 || hasExistingDoc('conceptNote')) &&
    (egaLetter?.length > 0 || hasExistingDoc('egaLetter'));
  const isDraftContinue = initialRecord?.status === 'Draft';

  const handlePreview = (file) => {
    let url = file.url;
    if (!url && file.originFileObj instanceof File) {
      url = URL.createObjectURL(file.originFileObj);
    }
    if (!url) return;

    setPreview({ open: true, url, title: file.name });
  };

  const closePreview = () => {
    if (preview.url?.startsWith('blob:')) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview({ open: false, url: null, title: '' });
  };

  const buildPayload = (status) => {
    const values = form.getFieldsValue(true);
    const planner = planners.find((item) => String(item.id) === String(values.assignedPlannerId));
    const selectedActivity = activities.find(
      (item) => String(item.id) === String(values.planActivityId)
    );
    const memberIds = values.teamMemberIds ?? [];

    return {
      ...values,
      annualPlanReference: values.annualPlanReference ?? null,
      activity: selectedActivity?.name ?? values.activity ?? null,
      planActivityId: values.useManualActivity ? null : values.planActivityId,
      conceptNote: uploadListToMeta(values.conceptNote),
      egaLetter: uploadListToMeta(values.egaLetter),
      feasibilityStudy: uploadListToMeta(values.feasibilityStudy),
      status,
      assignedPlannerName: planner?.name ?? null,
      budget: Number(values.budget) || 0,
      id: initialRecord?.id ?? null,
      teamMemberIds: memberIds,
    };
  };

  const handleSubmit = (status) => {
    const submit = () => onSubmit(buildPayload(status));

    if (status === 'Draft') {
      const teamMemberIds = form.getFieldValue('teamMemberIds') ?? [];
      if (teamMemberIds.length > 0) {
        form.validateFields(['remarks']).then(submit).catch(() => {});
        return;
      }

      submit();
      return;
    }

    form.validateFields().then(submit).catch(() => {});
  };

  return (
    <>
      <RegistrationModalShell
        open={open}
        title={isDraftContinue ? 'Continue Registration' : 'New Registration'}
        onCancel={onCancel}
        loading={loading}
        primaryAction={{
          label: 'Submit',
          onClick: () => handleSubmit('Not Started'),
          disabled: !documentsComplete || resourcesLoading,
          tooltip: !documentsComplete ? 'Attach all required documents' : undefined,
        }}
        secondaryActions={[
          {
            label: 'Save Draft',
            onClick: () => handleSubmit('Draft'),
            disabled: resourcesLoading,
          },
        ]}
      >
        {resourcesError && (
          <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {resourcesError}
          </p>
        )}

        <Form form={form} layout="vertical" className="registration-form">
          <FormSection title="Plan & Category">
            <Row gutter={16}>
              <Col xs={24} lg={12}>
                <Form.Item
                  name="annualPlanReference"
                  label="DICT Annual Plan"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="Select plan"
                    loading={resourcesLoading}
                    onChange={() => form.setFieldValue('planActivityId', null)}
                    options={annualPlans
                      .filter((plan) => plan.reference)
                      .map((plan) => ({
                        label: formatAnnualPlanLabel(plan),
                        value: plan.reference,
                      }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} lg={6}>
                <Form.Item
                  name="category"
                  label="Category"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Segmented
                    block
                    options={CATEGORY_OPTIONS}
                    onChange={() => {
                      form.setFieldValue('planActivityId', null);
                      form.setFieldValue('activity', null);
                    }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} lg={6}>
                <Form.Item
                  name="projectType"
                  label="Project Type"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Select placeholder="Select type" options={PROJECT_TYPE_OPTIONS} />
                </Form.Item>
              </Col>
            </Row>
          </FormSection>

          <Divider className="registration-divider" />

          <FormSection title="Activity & Project">
            <Row gutter={16} align="middle" className="mb-2">
              <Col flex="auto">
                <Form.Item name="useManualActivity" valuePropName="checked" noStyle>
                  <Switch size="small" checkedChildren="Manual" unCheckedChildren="Listed" />
                </Form.Item>
              </Col>
            </Row>

            {useManualActivity ? (
              <Form.Item
                name="manualActivity"
                label="Activity"
                rules={[{ required: true, message: 'Required' }]}
              >
                <Input placeholder="Activity name" />
              </Form.Item>
            ) : (
              <Form.Item
                name="planActivityId"
                label="Activity"
                rules={[{ required: true, message: 'Required' }]}
              >
                <Select placeholder="Select activity" options={activityOptions} />
              </Form.Item>
            )}

            <Row gutter={16}>
              <Col xs={24} md={14}>
                <Form.Item
                  name="projectName"
                  label="Project Name"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Input placeholder="Project name" />
                </Form.Item>
              </Col>
              <Col xs={24} md={10}>
                <Form.Item
                  name="budget"
                  label="Budget (TZS)"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <InputNumber
                    className="w-full"
                    min={0}
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => Number((value ?? '').replace(/,/g, ''))}
                    placeholder="0"
                    addonBefore="TZS"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              name="description"
              label="Description"
              rules={[{ required: true, message: 'Required' }]}
            >
              <TextArea rows={3} placeholder="Brief description" maxLength={500} />
            </Form.Item>
          </FormSection>

          <Divider className="registration-divider" />

          <FormSection title="Team">
            <Form.Item name="teamMemberIds" label="Members">
              <Select
                mode="multiple"
                allowClear
                placeholder={
                  teamMembers.length
                    ? 'Select members'
                    : 'No members available for your role'
                }
                disabled={!teamMembers.length}
                loading={resourcesLoading}
                options={teamMembers.map((member) => ({
                  label: member.name,
                  value: member.id,
                }))}
              />
            </Form.Item>
          </FormSection>

          <Divider className="registration-divider" />

          <FormSection title="Initial Documents">
            <div className="registration-upload-column">
              {DOCUMENT_FIELDS.map(({ name, label, required }) => (
                <Form.Item
                  key={name}
                  name={name}
                  label={required ? label : `${label} (Optional)`}
                  className={required ? undefined : 'registration-upload-optional'}
                  valuePropName="fileList"
                  getValueFromEvent={normFile}
                  rules={
                    !required || hasExistingDoc(name)
                      ? []
                      : [{ required: true, type: 'array', min: 1, message: 'Required' }]
                  }
                >
                  <Upload {...PDF_UPLOAD_PROPS} onPreview={handlePreview}>
                    <Button icon={<UploadOutlined />}>Upload</Button>
                  </Upload>
                </Form.Item>
              ))}
            </div>
          </FormSection>

          <Divider className="registration-divider" />

          <FormSection title="Planner">
            <Row gutter={16} align="middle">
              <Col xs={24} md={selectedPlanner ? 16 : 24}>
                <Form.Item name="assignedPlannerId" label="Assigned Planner">
                  <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder={
                      planners.length ? 'Select planner' : 'Assign planner after registration'
                    }
                    disabled={!planners.length}
                    loading={resourcesLoading}
                    options={planners.map((planner) => ({
                      label: planner.name,
                      value: planner.id,
                    }))}
                  />
                </Form.Item>
              </Col>
              {selectedPlanner && (
                <Col xs={24} md={8}>
                  <div className="registration-planner-chip">
                    <span className="registration-planner-avatar">
                      {selectedPlanner.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')
                        .slice(0, 2)}
                    </span>
                    <span className="text-sm font-medium text-ink">{selectedPlanner.name}</span>
                  </div>
                </Col>
              )}
            </Row>
          </FormSection>

          <Divider className="registration-divider" />

          <FormSection title="Initiation Remarks">
            <Form.Item
              name="remarks"
              label="Remarks"
              rules={[
                { required: true, message: 'Remarks are required.' },
                {
                  validator: (_, value) => {
                    const error = validateMinuteRemarks(value);
                    return error ? Promise.reject(new Error(error)) : Promise.resolve();
                  },
                },
              ]}
            >
              <TextArea
                rows={3}
                maxLength={2000}
                showCount
                placeholder="Enter remarks for project initiation (4–150 words, required on submit)"
              />
            </Form.Item>
          </FormSection>
        </Form>
      </RegistrationModalShell>

      {preview.open && preview.url && (
        <DocumentViewerModal
          fileUrl={preview.url}
          fileName={preview.title}
          title="Change Document"
          onClose={closePreview}
        />
      )}
    </>
  );
}

export default CreateRegistrationModal;
