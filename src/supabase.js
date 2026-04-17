import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://cigqycjvlesjfuscylkm.supabase.co'
const supabaseKey = 'sb_publishable_JwIuf2l_WgBWM7lkHF5Flg_sis-4SuQ'

export const supabase = createClient(supabaseUrl, supabaseKey)