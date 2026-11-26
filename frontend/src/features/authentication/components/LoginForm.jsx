import { Button, Checkbox, Form, Input } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import { readStoredRole, resolveReturnPath } from '../../../lib/navigationMemory';

export function LoginForm() {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loading } = useAuth();

  const handleSubmit = async (values) => {
    try {
      const session = await login(values);
      notifySuccess('Signed In Successfully.');
      const from = typeof location.state?.from === 'string' ? location.state.from : '';
      navigate(
        from || resolveReturnPath(readStoredRole() || session?.user?.roles?.[0]),
        { replace: true }
      );
    } catch (error) {
      const errorMessage =
        typeof error === 'string'
          ? error
          : error?.message || 'Unable to sign in. Please try again.';
      notifyError(errorMessage);
    }
  };

  return (
    <div className="w-full max-w-md bg-white rounded-lg shadow-lg px-8 py-10">
      <h1 className="text-xl font-bold text-ink mb-8 text-center">
        NSSF Account: Sign In
      </h1>

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleSubmit}
        autoComplete="off"
      >
        <Form.Item
          label={
            <span>
              <span className="text-red-500 mr-1">*</span>
              Email Address
            </span>
          }
          name="email"
          rules={[
            { required: true, message: 'Please Enter Your Email Address' },
            { type: 'email', message: 'Please Enter A Valid Email Address' },
          ]}
        >
          <Input size="large" placeholder="Email Address" />
        </Form.Item>

        <Form.Item
          label={
            <span>
              <span className="text-red-500 mr-1">*</span>
              Password
            </span>
          }
          name="password"
          rules={[{ required: true, message: 'Please Enter Your Password' }]}
        >
          <Input.Password size="large" placeholder="Password" />
        </Form.Item>

        <div className="flex items-center justify-between mb-6 -mt-2">
          <Form.Item name="remember" valuePropName="checked" noStyle initialValue={false}>
            <Checkbox>Remember Me</Checkbox>
          </Form.Item>
        </div>

        <Form.Item className="mb-0">
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={loading}
            className="h-11! font-semibold"
          >
            Sign In
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
}

export default LoginForm;
