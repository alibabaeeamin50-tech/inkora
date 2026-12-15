import {
  PenLine,
  FileUp,
  Workflow,
  CalendarCheck,
  AudioLines,
  Shapes,
  Sparkles
} from "lucide-react";

import { FeatureCard } from "./FeatureCard";

import styles from "./WorkspaceHome.module.css";

const features = [
  {
    title: "یادداشت هوشمند",
    description: "ساخت صفحات یادداشت با امکان نوشتن و طراحی آزاد",
    icon: PenLine,
    color: "#6658E8"
  },
  {
    title: "ویرایش PDF",
    description: "بازکردن اسناد و استفاده از تمام ابزارهای مشترک",
    icon: FileUp,
    color: "#FF8A76"
  },
  {
    title: "دیاگرام و نمودار",
    description: "ساخت نمودارهای درختی و بصری قابل ویرایش",
    icon: Workflow,
    color: "#50C6B3"
  },
  {
    title: "برنامه‌ریزی",
    description: "ساخت تسک‌لیست و برنامه‌ریز هفتگی",
    icon: CalendarCheck,
    color: "#9E8BF5"
  },
  {
    title: "استودیوی صوت",
    description: "ضبط و افزودن فایل صوتی به عناصر یادداشت",
    icon: AudioLines,
    color: "#E9A64E"
  },
  {
    title: "کتابخانه عناصر",
    description: "اشکال، آیکون‌ها، خطوط و اجزای طراحی",
    icon: Shapes,
    color: "#78A9E9"
  }
];

export function WorkspaceHome() {
  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>فضای شخصی شما</span>

          <h1>به INKORA خوش آمدی</h1>

          <p>
            ایده‌ها، یادداشت‌ها و اسناد خودت را در یک محیط یکپارچه مدیریت کن.
          </p>
        </div>

        <div className={styles.headingIcon}>
          <Sparkles size={25} />
        </div>
      </div>

      <section className={styles.welcome}>
        <div>
          <span>یک فضای آزاد برای خلاقیت</span>

          <h2>هر چیزی که در ذهن داری، اینجا ثبت کن.</h2>

          <p>
            از یک یادداشت ساده تا یک سند PDF چندصفحه‌ای؛
            همه‌چیز با یک موتور ویرایش مشترک.
          </p>
        </div>

        <div className={styles.art}>
          <div className={styles.paper}>
            <span />
            <span />
            <span />
            <div />
          </div>
        </div>
      </section>

      <div className={styles.sectionHeading}>
        <div>
          <h2>بخش‌های اصلی</h2>
          <span>ابزارهای محیط کاری INKORA</span>
        </div>
      </div>

      <div className={styles.featureGrid}>
        {features.map((feature) => (
          <FeatureCard
            key={feature.title}
            {...feature}
          />
        ))}
      </div>

      <section className={styles.engineNote}>
        <div className={styles.engineMark}>
          <PenLine size={20} />
        </div>

        <div>
          <strong>یک موتور ویرایش، دو نوع سند</strong>

          <p>
            نوت و PDF از یک ساختار مشترک برای قلم،
            هایلایتر، تصویر، صوت، شکل و سایر عناصر استفاده می‌کنند.
          </p>
        </div>
      </section>
    </div>
  );
}
