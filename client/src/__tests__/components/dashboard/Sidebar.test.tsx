import { render, screen, fireEvent } from '@testing-library/react';
import { Sidebar } from '@/components/dashboard/Sidebar';

jest.mock('@/components/shared/Icons', () => ({
  Icons: new Proxy({}, { get: () => (props: any) => null }),
}));

jest.mock('@/components/shared/Logo', () => ({
  Logo: () => <div data-testid="logo">Logo</div>,
}));

const baseProps = {
  onNav: jest.fn(),
  onLogout: jest.fn(),
  userEmail: 'alice@example.com',
  hasCloudflareCredentials: true,
  cloudflareOAuthConnected: true,
  isReady: true,
};

describe('Sidebar', () => {
  it('renders all navigation items', () => {
    render(<Sidebar current="balancers" {...baseProps} />);
    expect(screen.getAllByText('Traffic Balancers').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Deployments').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Agent Traces').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Settings').length).toBeGreaterThanOrEqual(1);
  });

  it('marks Agent Traces as active when current="ai-runs"', () => {
    render(<Sidebar current="ai-runs" {...baseProps} />);
    const btn = screen.getAllByText('Agent Traces')[0].closest('button');
    expect(btn).toHaveStyle('font-weight: 500');
  });

  it('does NOT mark Agent Traces as active when current="balancers"', () => {
    render(<Sidebar current="balancers" {...baseProps} />);
    const btn = screen.getAllByText('Agent Traces')[0].closest('button');
    expect(btn).toHaveStyle('font-weight: 400');
  });

  it('calls onNav with "ai-runs" when Agent Traces is clicked', () => {
    const onNav = jest.fn();
    render(<Sidebar current="ai-runs" {...baseProps} onNav={onNav} />);
    fireEvent.click(screen.getAllByText('Agent Traces')[0]);
    expect(onNav).toHaveBeenCalledWith('ai-runs');
  });

  it('shows "Cloudflare Connected" when credentials are present', () => {
    render(<Sidebar current="balancers" {...baseProps} hasCloudflareCredentials={true} />);
    expect(screen.getAllByText('Cloudflare Connected').length).toBeGreaterThanOrEqual(1);
  });

  it('shows "Cloudflare Not Connected" when credentials are absent', () => {
    render(<Sidebar current="balancers" {...baseProps} hasCloudflareCredentials={false} />);
    expect(screen.getAllByText('Cloudflare Not Connected').length).toBeGreaterThanOrEqual(1);
  });

  it('calls onLogout when Log out is clicked', () => {
    const onLogout = jest.fn();
    render(<Sidebar current="balancers" {...baseProps} onLogout={onLogout} />);
    fireEvent.click(screen.getAllByText('Log out')[0]);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('collapses desktop sidebar to icon-only mode when toggle is clicked', () => {
    localStorage.clear();
    render(<Sidebar current="balancers" {...baseProps} />);
    const collapseBtn = screen.getByLabelText('Collapse sidebar');
    fireEvent.click(collapseBtn);

    expect(screen.getByLabelText('Expand sidebar')).toBeInTheDocument();
    expect(localStorage.getItem('eb_sidebar_collapsed')).toBe('true');
    // Mobile drawer still renders text labels (1 instance instead of 2)
    expect(screen.getAllByText('Traffic Balancers')).toHaveLength(1);
  });

  it('displays plan name, expiry date, and 2FA method in sidebar status card', () => {
    render(
      <Sidebar
        current="balancers"
        {...baseProps}
        plan="pro-annual"
        isPro={true}
        planExpiresAt="2027-11-19T10:08:47.000Z"
        totpCount={1}
        passkeyCount={2}
      />,
    );
    expect(screen.getAllByText('Pro Annual').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Exp /).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('TOTP + Passkey').length).toBeGreaterThanOrEqual(1);
  });

  it('displays 2FA Off when no 2FA devices are enrolled', () => {
    render(<Sidebar current="balancers" {...baseProps} totpCount={0} passkeyCount={0} />);
    expect(screen.getAllByText('Off').length).toBeGreaterThanOrEqual(1);
  });
});
