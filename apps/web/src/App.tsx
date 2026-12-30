import { useEffect, useState } from 'react';

type ApiState = 'checking' | 'running' | 'unreachable';

const messages: Record<ApiState, string> = {
  checking: 'Checking the API...',
  running: 'The API is running.',
  unreachable: 'The API is not replying. Is "npm run dev" still running?',
};

export function App() {
  const [apiState, setApiState] = useState<ApiState>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => setApiState(response.ok ? 'running' : 'unreachable'))
      .catch(() => setApiState('unreachable'));
  }, []);

  return (
    <main>
      <h1>APIWatch</h1>
      <p role="status">{messages[apiState]}</p>
    </main>
  );
}
