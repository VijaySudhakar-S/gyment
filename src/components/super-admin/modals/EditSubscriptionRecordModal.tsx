import React, { useState, useEffect } from 'react';
import { Modal, Form, Select, DatePicker, Input, Button, App } from 'antd';
import dayjs from 'dayjs';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { subscriptionsApi, SubscriptionItem } from '@/lib/api/superadmin/subscriptions.api';
import { Edit, Calendar } from 'lucide-react';
import { fmtRs } from '@/lib/formatters';

interface EditSubscriptionRecordModalProps {
  open: boolean;
  onClose: () => void;
  subscription: SubscriptionItem | null;
  onSuccess: () => void;
}

export const EditSubscriptionRecordModal: React.FC<EditSubscriptionRecordModalProps> = ({
  open,
  onClose,
  subscription,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const loadPlans = async () => {
        try {
          setLoadingPlans(true);
          const res = await plansApi.getAll();
          if (res.status && Array.isArray(res.data)) {
            setPlans(res.data);
          }
        } catch (err) {
          console.error('Failed to load plans:', err);
        } finally {
          setLoadingPlans(false);
        }
      };
      loadPlans();
    }
  }, [open]);

  useEffect(() => {
    if (open && subscription) {
      form.setFieldsValue({
        planId: subscription.planId,
        billingCycle: subscription.billingCycle,
        startDate: dayjs(subscription.startDate),
        renewalDate: dayjs(subscription.renewalDate),
        price: subscription.price,
        status: subscription.status,
        notes: subscription.notes || '',
      });
    }
  }, [open, subscription, form]);

  const handleSubmit = async (values: any) => {
    if (!subscription) return;
    try {
      setSubmitting(true);
      const res = await subscriptionsApi.updateRecord(subscription.id, {
        planId: values.planId,
        billingCycle: values.billingCycle,
        startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : undefined,
        renewalDate: values.renewalDate ? values.renewalDate.format('YYYY-MM-DD') : undefined,
        price: Number(values.price) || 0,
        status: values.status,
        notes: values.notes,
      });

      if (res.status) {
        message.success('Subscription record updated successfully');
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      message.error(err.message || 'Failed to update subscription record');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title={
        <div className="flex items-center gap-2 pb-2 border-b border-gyment-border">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Edit className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gyment-text m-0">Edit Subscription Record</h3>
            <p className="text-xs text-gyment-muted m-0">
              Update history record dates, plan, status, or amount
            </p>
          </div>
        </div>
      }
      width={500}
      centered
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="pt-4 space-y-3.5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="planId"
            label={<span className="text-xs font-semibold text-gyment-text">Plan</span>}
            rules={[{ required: true, message: 'Please select a plan' }]}
            className="mb-0"
          >
            <Select
              loading={loadingPlans}
              className="w-full h-9 rounded-lg"
              options={plans.map((p) => ({
                value: p.id,
                label: p.name,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="billingCycle"
            label={<span className="text-xs font-semibold text-gyment-text">Billing Cycle</span>}
            rules={[{ required: true }]}
            className="mb-0"
          >
            <Select
              className="w-full h-9 rounded-lg"
              options={[
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'YEARLY', label: 'Yearly' },
              ]}
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="startDate"
            label={<span className="text-xs font-semibold text-gyment-text">Start Date</span>}
            rules={[{ required: true, message: 'Start date is required' }]}
            className="mb-0"
          >
            <DatePicker format="YYYY-MM-DD" className="w-full h-9 rounded-lg" />
          </Form.Item>

          <Form.Item
            name="renewalDate"
            label={<span className="text-xs font-semibold text-gyment-text">Renewal Date</span>}
            rules={[{ required: true, message: 'Renewal date is required' }]}
            className="mb-0"
          >
            <DatePicker format="YYYY-MM-DD" className="w-full h-9 rounded-lg" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="price"
            label={<span className="text-xs font-semibold text-gyment-text">Price / Fee (₹)</span>}
            rules={[{ required: true }]}
            className="mb-0"
          >
            <Input
              prefix={<span className="text-gyment-muted text-xs">₹</span>}
              type="number"
              className="w-full h-9 rounded-lg"
            />
          </Form.Item>

          <Form.Item
            name="status"
            label={<span className="text-xs font-semibold text-gyment-text">Record Status</span>}
            rules={[{ required: true }]}
            className="mb-0"
          >
            <Select
              className="w-full h-9 rounded-lg"
              options={[
                { value: 'ACTIVE', label: 'ACTIVE' },
                { value: 'TRIAL', label: 'TRIAL' },
                { value: 'EXPIRED', label: 'EXPIRED' },
                { value: 'PAST_DUE', label: 'PAST_DUE' },
                { value: 'CANCELLED', label: 'CANCELLED' },
              ]}
            />
          </Form.Item>
        </div>

        <Form.Item
          name="notes"
          label={<span className="text-xs font-semibold text-gyment-text">Notes</span>}
          className="mb-0"
        >
          <Input.TextArea
            rows={2}
            placeholder="Notes or reasons for modification..."
            className="rounded-lg"
          />
        </Form.Item>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-gyment-border">
          <Button onClick={onClose} disabled={submitting} className="rounded-lg text-xs font-semibold h-9">
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            className="bg-emerald-600 hover:bg-emerald-700 rounded-lg text-xs font-semibold h-9"
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
