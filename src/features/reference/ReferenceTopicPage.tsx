import { Notice, PageHeader, Section } from '../../shared/layout';
import type { ReferenceTopic } from './referenceData';

export function ReferenceTopicPage({ topic }: { topic: ReferenceTopic }) {
  return (
    <div className="page narrow">
      <PageHeader title={topic.title} />
      <Notice>
        These values may be out of date. Check them against the current regulation or datasheet
        before use.
      </Notice>
      {topic.sections.map(({ title, columns, rows, source, note }, i) => (
        <Section key={i} {...(title ? { title } : {})}>
          {columns ? (
            <div
              className="table-scroll"
              tabIndex={0}
              role="group"
              aria-label={title ?? topic.title}
            >
              <table>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            rows.map((row, r) => <p key={r}>{row[0]}</p>)
          )}
          {source && <p className="source">Source: {source}</p>}
          {note && <Notice tone="warning">{note}</Notice>}
        </Section>
      ))}
    </div>
  );
}
