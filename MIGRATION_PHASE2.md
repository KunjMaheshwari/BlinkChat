# Phase 2 Security Migration

## Message migration

The application now writes immutable individual documents at:

`messages/{threadId}/entries/{messageId}`

Legacy `messages/{threadId}.messages` arrays remain read-only and are not deleted automatically.

Run migration only in a maintenance window with explicit credentials:

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/service-account.json
export GCLOUD_PROJECT=your-project-id
npm run migrate:messages
```

The migration script:

- creates public and private profile documents for legacy users;
- creates username reservations for normalized existing usernames;
- copies each legacy array message to `legacy-{index}` subcollection documents;
- does not delete legacy arrays;
- skips profile/message documents already migrated.

Do not run the migration with service-account credentials in shell history or source files.

## Rollback

The application reads the new entry subcollection first. To roll back:

1. do not delete legacy message arrays;
2. restore the previous application build;
3. restore previous rules only if the old build is intentionally re-enabled;
4. leave public/private profile and username reservation documents in place.

The migration is additive and has no destructive step.
