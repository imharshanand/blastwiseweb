import { ExternalLink } from 'lucide-react';

import { BrandMark } from '../../shared/BrandMark';
import { DisclaimerList } from '../../shared/DisclaimerList';
import { PageHeader, Section } from '../../shared/layout';

const people = [
  {
    name: 'Dr Narayan K Bhagat',
    initials: 'NB',
    role: 'Project lead',
    summary: 'Blasting and rock engineering specialist, PhD',
    highlights: [
      'Assistant Professor, AcSIR',
      'Author of Principles & Practices of Rock Blasting',
      'Policy contributor, DGMS Circular 9/26',
      'Blasting expert, KHPL Bhutan',
      'MEAI-SCCL Award 2023',
    ],
    linkedIn: 'https://www.linkedin.com/in/dr-narayan-k-bhagat-12043567/',
  },
  {
    name: 'Harsh Anand',
    initials: 'HA',
    role: 'App developer',
    summary: 'Machine Learning Engineer',
    highlights: [],
    linkedIn: 'https://www.linkedin.com/in/imharshanand/',
  },
];

export function AboutPage() {
  return (
    <div className="page narrow">
      <PageHeader title="About" />
      <div className="about-brand">
        <BrandMark size={64} />
        <div>
          <p className="brand-name">BlastWise</p>
          <p>Rock blast planning in your browser.</p>
          <p className="muted">Version {__APP_VERSION__}</p>
        </div>
      </div>
      <Section title="What you can do">
        <ul className="bullets">
          <li>Calculate rock volume, explosive charge, specific charge and ground vibration</li>
          <li>
            Draw bench and tunnel layouts, play the firing order, spot problems, and save them or
            export a report
          </li>
          <li>Look up explosives, initiation systems and safety limits</li>
        </ul>
        <p className="muted">
          After the first visit the site also works without a connection. What you type stays in
          your browser and is not sent anywhere.
        </p>
      </Section>
      <Section title="Meet the team">
        <p>Blasting expertise and software, working together.</p>
        <ul className="people">
          {people.map((person) => (
            <li key={person.name}>
              <span className="avatar" aria-hidden="true">
                {person.initials}
              </span>
              <div>
                <h3>{person.name}</h3>
                <p className="role">{person.role}</p>
                <p>{person.summary}</p>
                {person.highlights.length > 0 && (
                  <ul className="bullets">
                    {person.highlights.map((highlight) => (
                      <li key={highlight}>{highlight}</li>
                    ))}
                  </ul>
                )}
                <a href={person.linkedIn} target="_blank" rel="noreferrer">
                  {person.name} on LinkedIn <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Disclaimer">
        <DisclaimerList />
      </Section>
      <p>
        <a href={`${import.meta.env.BASE_URL}licences.txt`}>Open-source licences</a> ·{' '}
        <a href={`${import.meta.env.BASE_URL}font-licences.txt`}>Font licences</a>
      </p>
    </div>
  );
}
