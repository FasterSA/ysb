/** Central, typed access to environment configuration. Nothing secret is hardcoded. */
function opt(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v : undefined;
}

export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV ?? "development";
  },
  get isProd() {
    return process.env.NODE_ENV === "production";
  },
  /** Public website origin, e.g. https://youthstartupbd.org */
  get appUrl() {
    return opt("APP_URL") ?? "http://localhost:3000";
  },
  /** Admin panel origin, e.g. https://admin.youthstartupbd.org */
  get adminUrl() {
    return opt("ADMIN_URL") ?? "http://localhost:3001";
  },
  /** Optional dedicated API origin (served by the web app behind Nginx). */
  get apiUrl() {
    return opt("API_URL") ?? `${opt("APP_URL") ?? "http://localhost:3000"}/api/v1`;
  },
  /** 32-byte hex/base64 key used for AES-GCM encryption of 2FA secrets. */
  get encryptionKey() {
    const k = opt("ENCRYPTION_KEY");
    if (!k) {
      if (process.env.NODE_ENV === "production") throw new Error("ENCRYPTION_KEY must be set in production");
      return "dev-only-insecure-key-change-me-0000000000000000";
    }
    return k;
  },
  get sessionDays() {
    return Number(opt("SESSION_DAYS") ?? 30);
  },
  get adminSessionHours() {
    return Number(opt("ADMIN_SESSION_HOURS") ?? 12);
  },
  smtp: {
    get host() {
      return opt("SMTP_HOST");
    },
    get port() {
      return Number(opt("SMTP_PORT") ?? 587);
    },
    get user() {
      return opt("SMTP_USER");
    },
    get pass() {
      return opt("SMTP_PASS");
    },
    get from() {
      return opt("EMAIL_FROM") ?? "Youth Startup Bangladesh <no-reply@localhost>";
    },
  },
  s3: {
    get endpoint() {
      return opt("S3_ENDPOINT");
    },
    get region() {
      return opt("S3_REGION") ?? "auto";
    },
    get accessKeyId() {
      return opt("S3_ACCESS_KEY_ID");
    },
    get secretAccessKey() {
      return opt("S3_SECRET_ACCESS_KEY");
    },
    get publicBucket() {
      return opt("S3_PUBLIC_BUCKET");
    },
    get privateBucket() {
      return opt("S3_PRIVATE_BUCKET");
    },
    get publicBaseUrl() {
      return opt("S3_PUBLIC_BASE_URL");
    },
  },
  get localStorageDir() {
    return opt("STORAGE_LOCAL_DIR") ?? "./storage";
  },
};
