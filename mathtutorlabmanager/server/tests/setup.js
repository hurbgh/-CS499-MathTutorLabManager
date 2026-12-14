// Every test runs against the TEST database, never the real one
process.env.PGDATABASE = 'tutorlab_test';