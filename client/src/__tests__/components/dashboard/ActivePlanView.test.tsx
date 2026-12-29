import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  ActivePlanView,
  LB_FEATURE_SPECS,
  GATEWAY_FEATURE_SPECS,
  UNIFIED_FEATURE_SPECS,
} from '@/components/dashboard/ActivePlanView';

describe('ActivePlanView', () => {
  const baseProps = {
    expiryDate: '29 December 2027, 11:00 AM',
    remainingTime: '364 days 23 hours 59 minutes left',
    loading: false,
    polling: false,
    error: '',
    onUpgrade: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders complete Pro Annual status, all 21 entitlements, and disabled downgrades', () => {
    render(<ActivePlanView {...baseProps} currentPlan="pro-annual" />);

    expect(screen.getByText('PRO ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('Subscription Active')).toBeInTheDocument();
    expect(screen.getByText('29 December 2027, 11:00 AM')).toBeInTheDocument();
    expect(screen.getByText('364 days 23 hours 59 minutes left')).toBeInTheDocument();
    expect(screen.getByText('21 / 21 Unlocked')).toBeInTheDocument();
    expect(screen.getByText('3 Balancer · 11 Gateway · 7 Unified Active')).toBeInTheDocument();

    const allSpecs = [...LB_FEATURE_SPECS, ...GATEWAY_FEATURE_SPECS, ...UNIFIED_FEATURE_SPECS];
    for (const spec of allSpecs) {
      expect(screen.getByText(spec.getTitle('pro'))).toBeInTheDocument();
    }

    expect(screen.getByText('CURRENT')).toBeInTheDocument();
    expect(screen.getByText('Current active plan')).toBeDisabled();
    expect(screen.getAllByText('Downgrade not available')).toHaveLength(3);
    expect(screen.getByText(/full tenure applies from any future upgrade, remaining days forfeited/i)).toBeInTheDocument();
    expect(screen.getByText(/Annual → monthly downgrade is not allowed/i)).toBeInTheDocument();
  });

  it('shows locked Pro features with hints for Lite plan and triggers upgrade callback', () => {
    const onUpgrade = jest.fn();
    render(<ActivePlanView {...baseProps} currentPlan="student" onUpgrade={onUpgrade} />);

    expect(screen.getByText('LITE ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('17 / 21 Unlocked')).toBeInTheDocument();
    expect(screen.getAllByText('Requires Pro Plan').length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText('Locked').length).toBeGreaterThanOrEqual(4);

    fireEvent.click(screen.getByRole('button', { name: 'Upgrade — Pay ₹250' }));
    expect(onUpgrade).toHaveBeenCalledWith('pro');

    fireEvent.click(screen.getByRole('button', { name: 'Upgrade — Pay ₹2821' }));
    expect(onUpgrade).toHaveBeenCalledWith('pro-annual');
  });

  it('filters entitlement groups via segmented tabs and restores all groups on All', async () => {
    render(<ActivePlanView {...baseProps} currentPlan="pro-annual" />);

    expect(screen.getByText('Unlimited load balancers')).toBeInTheDocument();
    expect(screen.getByText('BFF Multi-Upstream Fan-Out')).toBeInTheDocument();
    expect(screen.getByText('AI Agent')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Load Balancers/i }));
    expect(screen.getByText('Unlimited load balancers')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('BFF Multi-Upstream Fan-Out')).not.toBeInTheDocument();
      expect(screen.queryByText('AI Agent')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /API Gateways/i }));
    await waitFor(() => {
      expect(screen.getByText('BFF Multi-Upstream Fan-Out')).toBeInTheDocument();
      expect(screen.queryByText('Unlimited load balancers')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Unified Platform/i }));
    await waitFor(() => {
      expect(screen.getByText('AI Agent')).toBeInTheDocument();
      expect(screen.queryByText('BFF Multi-Upstream Fan-Out')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /All/i }));
    await waitFor(() => {
      expect(screen.getByText('Unlimited load balancers')).toBeInTheDocument();
      expect(screen.getByText('BFF Multi-Upstream Fan-Out')).toBeInTheDocument();
      expect(screen.getByText('AI Agent')).toBeInTheDocument();
    });
  });

  it('renders error and polling status messages when provided', () => {
    render(
      <ActivePlanView
        {...baseProps}
        currentPlan="student"
        polling
        error="Payment failed. Please try again."
      />,
    );

    expect(screen.getByText('Payment failed. Please try again.')).toBeInTheDocument();
    expect(screen.getByText('Verifying payment with Cashfree, please wait...')).toBeInTheDocument();
  });
});
