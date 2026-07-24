import { supabase } from '@/lib/supabase';
import type { ResolvedCase } from '@/types/database.types';

export const resolvedCasesService = {
  get: async (options?: any) => {
    if (!supabase) throw new Error('Supabase not configured');
    
    let query = supabase.from('resolved_cases').select('*', { count: 'exact' });

    if (options?.eq) {
      Object.entries(options.eq).forEach(([key, value]) => {
        if (value !== undefined) {
          query = query.eq(key, value);
        }
      });
    }

    if (options?.order) {
      query = query.order(options.order.column, { ascending: options.order.ascending });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error, count } = await query;
    return { data, error, count };
  }
};
