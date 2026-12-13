import React from 'react';

const renderInline = (text: string) => {
  const parts = text.split(/(\*\*.*?\*\*|`.*?`|\*.*?\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} style={{ color: 'var(--text)', fontWeight: 600 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          style={{
            background: 'var(--bg-3)',
            color: 'var(--text)',
            padding: '1px 5px',
            borderRadius: 4,
            fontSize: 12,
            fontFamily: 'var(--font-mono, monospace)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
};

const renderCell = (text: string) => {
  const lines = text.split(/<br\s*\/?>/i);
  return lines.map((line, idx) => (
    <React.Fragment key={idx}>
      {idx > 0 && <br />}
      {renderInline(line.trim())}
    </React.Fragment>
  ));
};

const isTableSeparator = (line: string) =>
  line.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);

const splitTableRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));

const parseAlign = (cell: string): 'left' | 'center' | 'right' => {
  if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
  if (cell.endsWith(':')) return 'right';
  return 'left';
};

export function FormattedMessage({ content }: { content: string }) {
  if (!content) return null;

  const rawBlocks = content.trim().split(/\n\n+/);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rawBlocks.map((block, bIdx) => {
        const trimmed = block.trim();

        if (trimmed.startsWith('```')) {
          const codeLines = trimmed.split('\n');
          const lastLine = codeLines[codeLines.length - 1];
          const codeContent = codeLines.slice(1, lastLine.startsWith('```') ? -1 : undefined).join('\n');
          return (
            <pre
              key={bIdx}
              style={{
                background: 'var(--bg-3)',
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm, 6px)',
                overflowX: 'auto',
                fontSize: 12,
                border: '1px solid var(--line)',
                margin: '4px 0',
                fontFamily: 'var(--font-mono, monospace)',
              }}
            >
              <code>{codeContent}</code>
            </pre>
          );
        }

        const lines = trimmed.split('\n');

        if (lines.length >= 2 && lines[0].includes('|') && isTableSeparator(lines[1])) {
          const headers = splitTableRow(lines[0]);
          const aligns = splitTableRow(lines[1]).map(parseAlign);
          const rows = lines.slice(2).filter((l) => l.trim().includes('|')).map(splitTableRow);

          return (
            <div
              key={bIdx}
              style={{
                overflowX: 'auto',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius-sm, 6px)',
                margin: '4px 0',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                <thead>
                  <tr style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--line)' }}>
                    {headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        style={{
                          padding: '7px 10px',
                          textAlign: aligns[hIdx] ?? 'left',
                          fontWeight: 600,
                          color: 'var(--text)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {renderCell(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      style={{
                        borderBottom: rIdx < rows.length - 1 ? '1px solid var(--line)' : undefined,
                      }}
                    >
                      {headers.map((_, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '7px 10px',
                            textAlign: aligns[cIdx] ?? 'left',
                            color: 'var(--text-2)',
                            verticalAlign: 'top',
                          }}
                        >
                          {renderCell(row[cIdx] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <div key={bIdx} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {lines.map((line, lIdx) => {
              if (/^\s*[-*]\s+/.test(line)) {
                return (
                  <div key={lIdx} style={{ display: 'flex', gap: 8, paddingLeft: 4 }}>
                    <span style={{ color: 'var(--accent)', flexShrink: 0, lineHeight: 1.5 }}>•</span>
                    <span style={{ minWidth: 0, flex: 1, lineHeight: 1.55 }}>
                      {renderInline(line.replace(/^\s*[-*]\s+/, ''))}
                    </span>
                  </div>
                );
              }

              if (/^\s*(\d+)\.\s+/.test(line)) {
                const num = line.match(/^\s*(\d+)\.\s+/)?.[1] ?? '';
                return (
                  <div key={lIdx} style={{ display: 'flex', gap: 8, paddingLeft: 4 }}>
                    <span style={{ color: 'var(--text-3)', flexShrink: 0, minWidth: 16, lineHeight: 1.5 }}>{num}.</span>
                    <span style={{ minWidth: 0, flex: 1, lineHeight: 1.55 }}>
                      {renderInline(line.replace(/^\s*\d+\.\s+/, ''))}
                    </span>
                  </div>
                );
              }

              if (/^#{1,4}\s+/.test(line)) {
                return (
                  <div key={lIdx} style={{ fontWeight: 600, color: 'var(--text)', margin: '4px 0 2px', lineHeight: 1.4 }}>
                    {renderInline(line.replace(/^#{1,4}\s+/, ''))}
                  </div>
                );
              }

              return (
                <div key={lIdx} style={{ minHeight: line ? undefined : 6, lineHeight: 1.55 }}>
                  {renderInline(line)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
