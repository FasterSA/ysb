process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://ysb:ysb_dev_pw@localhost:5432/ysb_test?schema=public";
process.env.ENCRYPTION_KEY = "test-key-0123456789abcdef0123456789abcdef";
process.env.APP_URL = "http://localhost:3000";
delete process.env.SMTP_HOST;
process.env.STORAGE_LOCAL_DIR = "/tmp/ysb-test-storage";
