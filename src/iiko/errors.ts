export type IikoErrorCode =
  | 'config'
  | 'forbidden_path'
  | 'network'
  | 'timeout'
  | 'bad_response'
  | 'auth_failed'
  | 'no_licence_slots'
  | 'no_api_licence'
  | 'permission_denied'
  | 'not_found'
  | 'bad_request'
  | 'business'
  | 'server';

/** An error whose message is safe and useful to show to the restaurant owner. */
export class IikoError extends Error {
  constructor(readonly code: IikoErrorCode, message: string, readonly status?: number) {
    super(message);
    this.name = 'IikoError';
  }
}

/**
 * Maps iiko answers to human messages. iiko returns text/plain errors;
 * an HTML answer means a wrong address, proxy or a restarting server.
 */
export function errorFromResponse(status: number, body: string, contentType: string | null, stage?: 'auth'): IikoError {
  const text = (body || '').trim().slice(0, 500);
  if (contentType && /html/i.test(contentType)) {
    return new IikoError('bad_response', 'The address answers, but it is not an iikoServer API (or the server is restarting). Check the address.', status);
  }
  if (status === 403) {
    if (/no connections available/i.test(text)) {
      return new IikoError('no_licence_slots', 'All iiko API connections are busy right now (licence slots are taken by other programs). Try again in a minute.', status);
    }
    if (/blocked within current license/i.test(text)) {
      return new IikoError('no_api_licence', 'This iiko server has no licence for the API. Ask your iiko dealer to enable it.', status);
    }
    return new IikoError('permission_denied', `The iiko user has no rights for this data. Give it the needed rights in iikoOffice. iiko says: ${text}`, status);
  }
  if (stage === 'auth' && (status === 401 || status === 400)) {
    return new IikoError('auth_failed', 'iiko rejected the login or password.', status);
  }
  if (status === 401) return new IikoError('auth_failed', 'iiko session is not valid (server restarted?). Try again.', status);
  if (status === 404) return new IikoError('not_found', 'iiko does not have this method or object (maybe an older server version).', status);
  if (status === 409) return new IikoError('business', `iiko: ${text}`, status);
  if (status === 400) return new IikoError('bad_request', `iiko did not accept the request: ${text}`, status);
  return new IikoError('server', `iiko server error ${status}: ${text}`, status);
}
