import { useState, type ReactNode } from 'react';
import type { AnalysisResult, Message } from '@briefready/shared';
import bakery from '../../../../../packages/shared/src/fixtures/bakery.json';
import LiteralBuild from './LiteralBuild';
import VisualResolver from '../visual-resolver/VisualResolver';
import Expectations from '../expectations/Expectations';
import Remote from '../expectations/Remote';
import { scenarios } from '../expectations/temp/scenarios';
import Checkin from '../checkin/Checkin';
import Disputes from '../disputes/Disputes';
import { disputes } from '../disputes/temp/disputes';

// Sample data until D's store is connected.
const result = bakery as AnalysisResult;
const messages: Message[] = [{ id: 'm1', kind: 'original', order: 0, createdAt: '', text: "Need a modern website for my bakery. It should have a menu page and a contact form. I'll send the photos. Need it ASAP." }];

function ExpectationsPage() {
  const [online, setOnline] = useState(window.location.hash.length > 1);
  if (window.location.hash.length > 1) return <Remote scenarios={scenarios} />;
  return (
    <>
      <p style={{ padding: 16 }}>
        Sample data. <button onClick={() => setOnline(!online)}>{online ? 'Use one device instead' : 'Use two devices instead'}</button>
      </p>
      {online ? <Remote scenarios={scenarios} /> : <Expectations scenarios={scenarios} />}
    </>
  );
}

export const personCPages: Record<string, ReactNode> = {
  '/build': <><LiteralBuild requirements={result.requirements} messages={messages} /><VisualResolver /></>,
  '/expectations': <ExpectationsPage />,
  '/checkin': <Checkin questions={result.questions.filter(q => q.state === 'open')} />,
  '/disputes': <Disputes disputes={disputes} />,
};
