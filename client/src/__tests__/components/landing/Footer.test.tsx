import { render, screen, waitFor } from '@testing-library/react';
import { Footer } from '@/components/landing/Footer';

describe('Footer', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      json: async () => ({ status: 'ok' }),
    }) as jest.Mock;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('displays exact legal operator name ANKAN SAHA and support email', async () => {
    render(<Footer />);
    expect(screen.getByText(/Operated by ANKAN SAHA/)).toBeInTheDocument();
    const emailLink = screen.getByRole('link', { name: 'connect@ankan.in' });
    expect(emailLink).toHaveAttribute('href', 'mailto:connect@ankan.in');
    await waitFor(() => expect(screen.getByText(/(operational|degraded)/i)).toBeInTheDocument());
  });

  it('renders working links to Contact Us, Terms & Conditions, Privacy Policy, and Refund & Cancellation Policy', async () => {
    render(<Footer />);
    expect(screen.getByRole('link', { name: 'Contact Us' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'Terms & Conditions' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Refund & Cancellation Policy' })).toHaveAttribute('href', '/refund-policy');
    await waitFor(() => expect(screen.getByText(/(operational|degraded)/i)).toBeInTheDocument());
  });
});
