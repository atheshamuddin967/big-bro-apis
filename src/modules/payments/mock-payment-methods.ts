export const MOCK_PAYMENT_METHODS = {
  SUCCESS: 'mock_pm_success',
  AUTH_FAIL: 'mock_pm_auth_fail',
  CAPTURE_FAIL: 'mock_pm_capture_fail',
  VOID_FAIL: 'mock_pm_void_fail',
  RETRY_REQUIRED: 'mock_pm_retry_required',
} as const;

export type MockPaymentMethodToken =
  (typeof MOCK_PAYMENT_METHODS)[keyof typeof MOCK_PAYMENT_METHODS];

export const MOCK_SAVED_PAYMENT_METHODS = [
  {
    id: MOCK_PAYMENT_METHODS.SUCCESS,
    label: 'Mock Visa ending 4242',
    brand: 'visa',
    last4: '4242',
    isDefault: true,
  },
  {
    id: MOCK_PAYMENT_METHODS.AUTH_FAIL,
    label: 'Mock auth failure card',
    brand: 'visa',
    last4: '0002',
    isDefault: false,
  },
  {
    id: MOCK_PAYMENT_METHODS.RETRY_REQUIRED,
    label: 'Mock retry required card',
    brand: 'mastercard',
    last4: '0119',
    isDefault: false,
  },
] as const;
