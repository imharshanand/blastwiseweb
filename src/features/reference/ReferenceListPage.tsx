import { ChevronRight, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { PageHeader, Section } from '../../shared/layout';
import {
  referenceCategories,
  referenceTopics,
  topicMatches,
  type ReferenceTopic,
} from './referenceData';

export function ReferenceListPage() {
  const [query, setQuery] = useState('');
  const matches = referenceTopics.filter((topic) => topicMatches(topic, query.trim()));
  const categories = Object.entries(referenceCategories) as [ReferenceTopic['category'], string][];
  return (
    <div className="page narrow">
      <PageHeader title="Reference" />
      <div className="search">
        <Search size={20} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search tables"
          placeholder="Search tables"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <p role="status" className={matches.length === 0 ? 'empty' : 'visually-hidden'}>
        {matches.length === 0
          ? `No tables match “${query.trim()}”.`
          : `${matches.length} tables shown`}
      </p>
      {categories.map(([category, title]) => {
        const topics = matches.filter((topic) => topic.category === category);
        return (
          topics.length > 0 && (
            <Section key={category} title={title}>
              <ul className="plain-links">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <Link to={`/reference/${topic.id}`}>
                      {topic.title}
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )
        );
      })}
    </div>
  );
}
