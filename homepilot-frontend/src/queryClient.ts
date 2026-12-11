import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { UnauthorizedError } from './api/client'
import { ME_KEY } from './features/auth/useMe'

/**
 * Herhangi bir istek 401 dönerse oturum düşmüş demektir: kullanıcı bilgisini sıfırla,
 * RequireAuth giriş sayfasına yönlendirir.
 */
export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => handleUnauthorized(error) }),
    mutationCache: new MutationCache({ onError: (error) => handleUnauthorized(error) }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, error) => !(error instanceof UnauthorizedError) && count < 2,
      },
    },
  })

  function handleUnauthorized(error: unknown) {
    if (error instanceof UnauthorizedError && client.getQueryData(ME_KEY)) {
      client.setQueryData(ME_KEY, null)
    }
  }

  return client
}
