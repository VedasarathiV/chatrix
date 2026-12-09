import { lazy, Suspense } from 'react';

interface QueryDevtoolsConfig {
  enableQueryDevtools?: boolean;
}

interface QueryDevtoolsGateProps {
  config?: QueryDevtoolsConfig;
  isDevelopment?: boolean;
}

const LazyReactQueryDevtools = lazy(() =>
  import('@tanstack/react-query-devtools/production').then(({ ReactQueryDevtools }) => ({
    default: ReactQueryDevtools,
  })),
);

export const shouldEnableQueryDevtools = ({
  isDevelopment = false,
  config = typeof window === 'undefined' ? undefined : window.__LIBRECHAT_CONFIG__,
}: QueryDevtoolsGateProps = {}) =>
  Boolean((isDevelopment && import.meta.env.VITE_SHOW_QUERY_DEVTOOLS === 'true') || config?.enableQueryDevtools === true);

export default function QueryDevtoolsGate({ isDevelopment, config }: QueryDevtoolsGateProps = {}) {
  if (!shouldEnableQueryDevtools({ isDevelopment, config })) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyReactQueryDevtools initialIsOpen={false} position="top-right" />
    </Suspense>
  );
}
