import { CommunityRoleChange } from "./CommunityRoleChange";
import type { ApiUser } from "../../../services/api/inkoraApi";
import styles from "./ProfilePage.module.css";

export function AccountSettingsPage({ user }: { user: ApiUser }) {
  return (
    <main className={styles.page} dir="rtl">
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>حساب و ترجیحات</span>
          <h1>تنظیمات</h1>
          <p>نوع حساب خودت را مدیریت کن.</p>
        </div>
      </header>
      <section className={styles.detailsCard}>
        <CommunityRoleChange user={user} />
      </section>
    </main>
  );
}
