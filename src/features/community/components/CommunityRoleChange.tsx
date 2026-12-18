import { useEffect, useState } from "react";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "../../auth/context/AuthProvider";
import { apiUpdateCommunityRole, type ApiUser } from "../../../services/api/inkoraApi";
import styles from "./CommunityRoleChange.module.css";

type CommunityRole = ApiUser["communityRole"];

export function CommunityRoleChange({
  user
}: {
  user: Pick<ApiUser, "communityRole" | "communityRoleChangeUsed">;
}) {
  const { acceptProfile } = useAuth();
  const [selectedRole, setSelectedRole] = useState<CommunityRole>(user.communityRole);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedRole(user.communityRole);
  }, [user.communityRole]);

  const handleSave = async () => {
    if (saving || user.communityRoleChangeUsed || selectedRole === user.communityRole) return;
    setSaving(true);
    try {
      const response = await apiUpdateCommunityRole(selectedRole);
      acceptProfile(response.data);
      toast.success("نقش حساب تغییر کرد. این تغییر دیگر قابل بازگشت نیست.");
    } catch (error) {
      console.error("Changing the community role failed:", error);
      toast.error(error instanceof Error ? error.message : "تغییر نقش حساب ناموفق بود.");
    } finally {
      setSaving(false);
    }
  };

  const roleOptions: Array<{
    id: CommunityRole;
    label: string;
    description: string;
    Icon: typeof GraduationCap;
  }> = [
    {
      id: "student",
      label: "محصل",
      description: "یادگیری و پیگیری برنامه",
      Icon: GraduationCap
    },
    {
      id: "advisor",
      label: "مشاور",
      description: "راهنمایی و ارتباط با محصل",
      Icon: ShieldCheck
    }
  ];

  return (
    <section className={styles.root} aria-labelledby="community-role-heading">
      <header className={styles.header}>
        <h2 id="community-role-heading">تغییر نقش حساب</h2>
        <p>می‌توانی نقش محصل یا مشاور را فقط یک‌بار تغییر بدهی.</p>
      </header>
      <div className={styles.options} role="group" aria-label="نقش جدید">
        {roleOptions.map(({ id, label, description, Icon }) => (
          <button
            type="button"
            key={id}
            className={selectedRole === id ? styles.optionSelected : styles.option}
            aria-pressed={selectedRole === id}
            disabled={saving || user.communityRoleChangeUsed}
            onClick={() => setSelectedRole(id)}
          >
            <Icon size={17} />
            <span>
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
          </button>
        ))}
      </div>
      <p className={user.communityRoleChangeUsed ? styles.noticeUsed : styles.notice}>
        {user.communityRoleChangeUsed
          ? "فرصت تغییر یک‌باره استفاده شده است."
          : "پس از ذخیره، نقش فعلی قابل بازگشت نیست."}
      </p>
      <button
        type="button"
        className={styles.submit}
        disabled={saving || user.communityRoleChangeUsed || selectedRole === user.communityRole}
        onClick={() => void handleSave()}
      >
        {saving ? "در حال ذخیره..." : "ذخیره نقش"}
      </button>
    </section>
  );
}
