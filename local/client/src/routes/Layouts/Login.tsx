import { useEffect } from 'react';
import { useRecoilState } from 'recoil';
import { useAuthContext } from '~/hooks/AuthContext';
import { useLocalize } from '~/hooks';
import StartupLayout from './Startup';
import store from '~/store';

export default function LoginLayout() {
  const { isAuthenticated, error } = useAuthContext();
  const localize = useLocalize();
  const [queriesEnabled, setQueriesEnabled] = useRecoilState<boolean>(store.queriesEnabled);
  useEffect(() => {
    if (queriesEnabled) {
      return;
    }
    const timeout: NodeJS.Timeout = setTimeout(() => {
      setQueriesEnabled(true);
    }, 500);

    return () => {
      clearTimeout(timeout);
    };
  }, [queriesEnabled, setQueriesEnabled]);
  if (import.meta.env.VITE_CHATRIX_LOCAL_MODE === 'true') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface-primary px-6 text-text-primary">
        <img src="/assets/chatrix-logo.png" alt="Chatrix" className="h-14 w-auto" />
        {error ? (
          <>
            <p role="alert">{localize('com_auth_error_login_server')}</p>
            <button type="button" onClick={() => window.location.reload()} className="rounded-xl border border-border-medium px-5 py-3">
              {localize('com_ui_retry')}
            </button>
          </>
        ) : (
          <p role="status">{localize('com_ui_loading')}</p>
        )}
      </main>
    );
  }
  return <StartupLayout isAuthenticated={isAuthenticated} />;
}
