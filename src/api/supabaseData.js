import { supabase } from '@/lib/supabase';

const TABLES = {
  Candidate: 'candidates',
  BiasAlert: 'bias_alerts',
  BiasReport: 'bias_reports',
  AlertThreshold: 'alert_thresholds',
};

function makeEntity(table) {
  return {
    async list(sort = '-created_date', limit) {
      const descending =
        typeof sort === 'string' && sort.startsWith('-');

      const requestedColumn =
        typeof sort === 'string'
          ? sort.replace(/^-/, '')
          : 'created_date';

      const column =
        /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(requestedColumn)
          ? requestedColumn
          : 'created_date';

      let query = supabase
        .from(table)
        .select('*')
        .order(column, {
          ascending: !descending,
        });

      if (typeof limit === 'number') {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      return data ?? [];
    },

    async filter(filters = {}) {
      let query = supabase.from(table).select('*');

      for (const [key, value] of Object.entries(filters)) {
        query = query.eq(key, value);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      return data ?? [];
    },

    async create(values) {
      if (
        !values ||
        typeof values !== 'object' ||
        Array.isArray(values)
      ) {
        throw new TypeError(
          `Invalid ${table} insert payload.`
        );
      }

      const { data, error } = await supabase
        .from(table)
        .insert(values)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    },

    async bulkCreate(rows) {
      if (!Array.isArray(rows) || rows.length === 0) {
        return [];
      }

      if (
        rows.some(
          row =>
            !row ||
            typeof row !== 'object' ||
            Array.isArray(row)
        )
      ) {
        throw new TypeError(
          `Invalid ${table} bulk insert payload.`
        );
      }

      const { data, error } = await supabase
        .from(table)
        .insert(rows)
        .select();

      if (error) {
        throw error;
      }

      return data ?? [];
    },

    async update(id, values) {
      if (
        !id ||
        !values ||
        typeof values !== 'object' ||
        Array.isArray(values)
      ) {
        throw new TypeError(
          `Invalid ${table} update payload.`
        );
      }

      const { data, error } = await supabase
        .from(table)
        .update(values)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    },

    async delete(id) {
      if (!id) {
        throw new TypeError(
          `A record ID is required to delete from ${table}.`
        );
      }

      /*
       * Return the deleted row.
       *
       * This is important because it allows us to verify that
       * Supabase actually deleted something instead of silently
       * returning an empty result.
       */
      const { data, error } = await supabase
        .from(table)
        .delete()
        .eq('id', id)
        .select();

      if (error) {
        throw new Error(
          `Failed to delete record from ${table}: ${error.message}`
        );
      }

      if (!data || data.length === 0) {
        throw new Error(
          `No record was deleted from ${table}. The candidate may not exist, or Supabase Row Level Security (RLS) may be blocking the delete.`
        );
      }

      return data[0];
    },
  };
}

const entities = Object.fromEntries(
  Object.entries(TABLES).map(
    ([name, table]) => [name, makeEntity(table)]
  )
);

export const db = {
  entities,

  auth: {
    async me() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        throw new Error('Not signed in');
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) {
        throw error;
      }

      return {
        ...data,
        email: data.email || user.email,
      };
    },

    async updateMe(values) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        throw new Error('Not signed in');
      }

      const allowedFields = [
        'department',
        'job_title',
        'phone',
      ];

      const safeValues = Object.fromEntries(
        Object.entries(values || {}).filter(
          ([key]) => allowedFields.includes(key)
        )
      );

      if (Object.keys(safeValues).length === 0) {
        throw new Error(
          'No editable profile fields were provided.'
        );
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(safeValues)
        .eq('id', user.id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    },

    async logout(redirect) {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      if (redirect) {
        window.location.assign('/login');
      }
    },

    redirectToLogin() {
      window.location.assign('/login');
    },
  },

  integrations: {
    Core: {
      async InvokeLLM({ prompt }) {
        const { data, error } =
          await supabase.functions.invoke(
            'biasguard-ai',
            {
              body: { prompt },
            }
          );

        if (error) {
          throw new Error(
            "AI service isn't configured yet. Deploy the 'biasguard-ai' Supabase Edge Function first."
          );
        }

        return data?.reply ?? data?.text ?? data;
      },

      async SendEmail(payload) {
        const { data, error } =
          await supabase.functions.invoke(
            'send-email',
            {
              body: payload,
            }
          );

        if (error) {
          throw new Error(
            "Email service isn't configured yet. Deploy the 'send-email' Supabase Edge Function first."
          );
        }

        return data;
      },
    },
  },
};