import { render, screen } from '@testing-library/react';
import { FormattedMessage } from '@/components/shared/FormattedMessage';

describe('FormattedMessage', () => {
  it('renders GFM markdown tables with inline formatting and <br> line breaks', () => {
    const content = [
      'Here are your domains and their A records:',
      '',
      '| Domain | A Records (Name → IP) |',
      '|--------|------------------------|',
      '| ankan.in | *(none — only AAAA for ankan.in → 100::)* |',
      '| nexoral.in | apiedge.nexoral.in → 20.235.108.187<br>expireo.nexoral.in → 144.24.100.250<br>nexoral.in → 216.198.79.1 |',
      '| playnight.in | api.playnight.in → 140.245.25.191<br/>playnight.in → 216.198.79.1 |',
    ].join('\n');

    const { container } = render(<FormattedMessage content={content} />);

    expect(screen.getByText('Here are your domains and their A records:')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Domain' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'A Records (Name → IP)' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'ankan.in' })).toBeInTheDocument();
    expect(container.querySelector('em')).toHaveTextContent('(none — only AAAA for ankan.in → 100::)');
    expect(container.querySelectorAll('tbody br')).toHaveLength(3);
    expect(container.textContent).not.toContain('<br>');
  });

  it('escapes arbitrary HTML inside table cells', () => {
    const content = [
      '| Name | Value |',
      '| --- | ---: |',
      '| xss | <img src=x onerror=alert(1)> |',
    ].join('\n');

    const { container } = render(<FormattedMessage content={content} />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('cell', { name: '<img src=x onerror=alert(1)>' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Value' })).toHaveStyle({ textAlign: 'right' });
  });
});
