#!/bin/sh
# Regenerates src/lib/database.types.ts from the local database.
set -e
npx supabase gen types typescript --schema public > src/lib/database.types.ts
