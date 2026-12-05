import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, Button, App } from 'antd';
import { GymData } from '@/types/gym';
import { gymsApi } from '@/lib/api/superadmin/gyms.api';
import { Building2, Mail, Phone, MapPin, User } from 'lucide-react';

interface EditGymModalProps {
  open: boolean;
  onClose: () => void;
  gym: GymData | null;
  onSuccess: () => void;
}

export const EditGymModal: React.FC<EditGymModalProps> = ({
  open,
  onClose,
  gym,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (gym && open) {
      form.setFieldsValue({
        name: gym.name,
        location: gym.location,
        ownerName: gym.ownerName || gym.primaryAdmin?.name || '',
        contactEmail: gym.contactEmail || gym.primaryAdmin?.email || '',
        contactPhone: gym.contactPhone || gym.primaryAdmin?.phone || '',
        ownerPhone: gym.ownerPhone || gym.primaryAdmin?.phone || '',
        address: gym.address || '',
        city: gym.city || '',
        state: gym.state || '',
        status: gym.status,
      });
    }
  }, [gym, open, form]);

  const handleSubmit = async (values: any) => {
    if (!gym) return;
    try {
      setLoading(true);
      const res = await gymsApi.update(gym.id, values);
      if (res.status) {
        message.success('Gym details updated successfully');
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      message.error(err.message || 'Failed to update gym details');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title={
        <div className="flex items-center gap-2 text-base font-bold text-gyment-text pb-2 border-b border-gyment-border">
          <Building2 className="w-4 h-4 text-emerald-600" />
          <span>Edit Gym Details</span>
        </div>
      }
      width={560}
      centered
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="pt-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="name"
            label={<span className="text-xs font-semibold text-gyment-text">Gym Name</span>}
            rules={[{ required: true, message: 'Gym name is required' }]}
            className="mb-0"
          >
            <Input placeholder="E.g. Gold's Gym" className="rounded-lg h-9" />
          </Form.Item>

          <Form.Item
            name="location"
            label={<span className="text-xs font-semibold text-gyment-text">Location / Branch</span>}
            rules={[{ required: true, message: 'Location is required' }]}
            className="mb-0"
          >
            <Input placeholder="E.g. Downtown Central" className="rounded-lg h-9" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="ownerName"
            label={<span className="text-xs font-semibold text-gyment-text">Owner Name</span>}
            className="mb-0"
          >
            <Input prefix={<User className="w-3.5 h-3.5 text-gyment-muted" />} placeholder="Owner full name" className="rounded-lg h-9" />
          </Form.Item>

          <Form.Item
            name="contactPhone"
            label={<span className="text-xs font-semibold text-gyment-text">Contact Phone</span>}
            className="mb-0"
          >
            <Input prefix={<Phone className="w-3.5 h-3.5 text-gyment-muted" />} placeholder="+91..." className="rounded-lg h-9" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Form.Item
            name="contactEmail"
            label={<span className="text-xs font-semibold text-gyment-text">Contact Email</span>}
            rules={[{ type: 'email', message: 'Enter a valid email' }]}
            className="mb-0"
          >
            <Input prefix={<Mail className="w-3.5 h-3.5 text-gyment-muted" />} placeholder="gym@example.com" className="rounded-lg h-9" />
          </Form.Item>

          <Form.Item
            name="status"
            label={<span className="text-xs font-semibold text-gyment-text">Gym Status</span>}
            className="mb-0"
          >
            <Select
              className="w-full h-9 rounded-lg"
              options={[
                { value: 'ACTIVE', label: 'ACTIVE' },
                { value: 'TRIAL', label: 'TRIAL' },
                { value: 'SUSPENDED', label: 'SUSPENDED' },
                { value: 'INACTIVE', label: 'INACTIVE' },
              ]}
            />
          </Form.Item>
        </div>

        <Form.Item
          name="address"
          label={<span className="text-xs font-semibold text-gyment-text">Street Address</span>}
          className="mb-0"
        >
          <Input.TextArea rows={2} placeholder="Full address..." className="rounded-lg" />
        </Form.Item>

        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="city"
            label={<span className="text-xs font-semibold text-gyment-text">City</span>}
            className="mb-0"
          >
            <Input placeholder="City" className="rounded-lg h-9" />
          </Form.Item>
          <Form.Item
            name="state"
            label={<span className="text-xs font-semibold text-gyment-text">State</span>}
            className="mb-0"
          >
            <Input placeholder="State" className="rounded-lg h-9" />
          </Form.Item>
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-gyment-border">
          <Button onClick={onClose} disabled={loading} className="rounded-lg text-xs font-semibold h-9">
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            className="bg-emerald-600 hover:bg-emerald-700 rounded-lg text-xs font-semibold h-9"
          >
            Save Changes
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
