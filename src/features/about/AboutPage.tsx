import { BrandMark } from '../../shared/BrandMark';
import { DisclaimerList } from '../../shared/DisclaimerList';
import { PageHeader, Section } from '../../shared/layout';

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
