/* Online database connection. Empty = the app runs on this device only.
   The key here is Supabase's public "publishable" (anon) key: it is meant to be in web pages.
   The database's row-level security rules decide what each signed-in leader can see and change. */
window.PLBOOK_CONFIG = {
  supabaseUrl: 'https://plgywehnykanlbgnjejy.supabase.co',
  supabaseKey: 'sb_publishable_wXbO_vRlE4Bviou4i2cArQ_uZzvSt6O',
};
