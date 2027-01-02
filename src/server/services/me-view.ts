/** GET /api/me 응답. docs/API.md §10 */
export type Me = {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  hasPassword: boolean;
};
