import { useEffect, useMemo, useState } from "react";
import { FileText, Filter, Plus, Search, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { ApiError } from "../../../services/api/client";
import {
  apiAddReportComment,
  apiCreateReport,
  apiDeleteAttachment,
  apiDownloadAttachment,
  apiGetHealth,
  apiGetReport,
  apiListAdminUsers,
  apiListReports,
  apiResubmitReport,
  apiReviewReport,
  apiSubmitReport,
  apiUpdateReport,
  apiUploadReportFile,
  type ApiReport,
  type ApiAdminUser
} from "../../../services/api/inkoraApi";
import styles from "./OnlineReports.module.css";

interface OnlineReportsProps {
  isAdmin: boolean;
}

type StatusFilter = "all" | "draft" | "submitted" | "reviewed" | "rejected";

const STATUS_LABELS: Record<ApiReport["status"], string> = {
  draft: "پیش‌نویس",
  submitted: "در انتظار بررسی",
  reviewed: "تأییدشده",
  rejected: "نیازمند اصلاح"
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function OnlineReports({ isAdmin }: OnlineReportsProps) {
  const [reports, setReports] = useState<ApiReport[]>([]);
  const [users, setUsers] = useState<ApiAdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ApiReport | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [comment, setComment] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileStorageAvailable, setFileStorageAvailable] = useState<boolean | null>(null);

  const loadReports = async () => {
    setLoading(true);
    try {
      const response = await apiListReports(statusFilter === "all" ? undefined : statusFilter);
      setReports(response.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "بارگذاری گزارش‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, [statusFilter]);

  useEffect(() => {
    void apiGetHealth()
      .then((response) => setFileStorageAvailable(response.storage.fileAttachments))
      .catch(() => setFileStorageAvailable(null));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void apiListAdminUsers()
      .then((response) => setUsers(response.data))
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "بارگذاری کاربران ناموفق بود."));
  }, [isAdmin]);

  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      return;
    }
    void apiGetReport(selectedId)
      .then((response) => {
        setSelected(response.data);
        setEditTitle(response.data.title);
        setEditDescription(response.data.description);
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "بارگذاری جزئیات ناموفق بود."));
  }, [selectedId]);

  const filteredReports = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return reports;
    return reports.filter((report) =>
      `${report.title} ${report.description} ${report.author_name ?? ""}`.toLocaleLowerCase().includes(query)
    );
  }, [reports, search]);

  const refreshSelected = async (id: string) => {
    const response = await apiGetReport(id);
    setSelected(response.data);
  };

  return (
    <section className={styles.page} dir="rtl">
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>{isAdmin ? "مدیریت گزارش‌ها" : "گزارش کار"}</span>
          <h1>{isAdmin ? "بررسی گزارش کاربران" : "گزارش‌های کار من"}</h1>
          <p>{isAdmin ? "ثبت، بررسی و پاسخ به گزارش‌های ارسال‌شده." : "پیش‌نویس‌ها، ارسال‌ها و وضعیت بررسی را مدیریت کن."}</p>
        </div>
        {!isAdmin && (
          <button type="button" className={styles.primaryButton} onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> گزارش جدید
          </button>
        )}
      </header>

      {fileStorageAvailable !== true && (
        <aside className={styles.storageNotice} role="status">
          {fileStorageAvailable === false
            ? "فضای ذخیره‌سازی آنلاین فایل‌ها هنوز فعال نشده است؛ ثبت و بررسی گزارش‌های متنی همچنان در دسترس است."
            : "وضعیت فضای ذخیره‌سازی آنلاین فایل‌ها مشخص نیست؛ برای جلوگیری از ارسال ناموفق، پیوست‌ها موقتاً غیرفعال هستند."}
        </aside>
      )}

      {isAdmin && users.length > 0 && (
        <aside className={styles.userSummary}>
          <strong>{users.length.toLocaleString("fa-IR")} کاربر</strong>
          <span>{users.filter((user) => user.role === "admin").length.toLocaleString("fa-IR")} مدیر</span>
        </aside>
      )}

      <div className={styles.toolbar}>
        <label className={styles.searchBox}>
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جست‌وجو در گزارش‌ها" />
        </label>
        <label className={styles.filterBox}>
          <Filter size={16} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="draft">پیش‌نویس</option>
            <option value="submitted">در انتظار بررسی</option>
            <option value="reviewed">تأییدشده</option>
            <option value="rejected">نیازمند اصلاح</option>
          </select>
        </label>
      </div>

      {loading ? (
        <div className={styles.state}><span className={styles.spinner} /> در حال بارگذاری گزارش‌ها...</div>
      ) : filteredReports.length === 0 ? (
        <div className={styles.state}><FileText size={24} /><strong>گزارشی یافت نشد</strong><p>فیلترها را تغییر دهید یا گزارش جدید بسازید.</p></div>
      ) : (
        <div className={styles.layout}>
          <div className={styles.list}>
            {filteredReports.map((report) => (
              <button
                type="button"
                key={report.id}
                className={selectedId === report.id ? styles.reportActive : styles.reportItem}
                onClick={() => setSelectedId(report.id)}
              >
                <span className={`${styles.status} ${styles[`status_${report.status}`]}`}>{STATUS_LABELS[report.status]}</span>
                <strong>{report.title}</strong>
                <p>{report.description || "توضیحی ثبت نشده است."}</p>
                <time>{formatDate(report.updated_at)}</time>
              </button>
            ))}
          </div>

          {selected && (
            <article className={styles.detail}>
              <header>
                <div>
                  <span className={`${styles.status} ${styles[`status_${selected.status}`]}`}>{STATUS_LABELS[selected.status]}</span>
                  <h2>{selected.title}</h2>
                </div>
                <button type="button" aria-label="بستن جزئیات" onClick={() => setSelectedId(null)}><X size={17} /></button>
              </header>
              <p className={styles.description}>{selected.description || "توضیحی ثبت نشده است."}</p>

              <dl className={styles.meta}>
                <div><dt>ایجاد</dt><dd>{formatDate(selected.created_at)}</dd></div>
                <div><dt>ارسال</dt><dd>{formatDate(selected.submitted_at)}</dd></div>
                <div><dt>بررسی</dt><dd>{formatDate(selected.reviewed_at)}</dd></div>
              </dl>

              <section className={styles.attachments}>
                <h3>فایل‌های ضمیمه</h3>
                {selected.attachments?.length ? (
                  <div>
                    {selected.attachments.map((attachment) => (
                      <div className={styles.attachment} key={attachment.id}>
                        <button type="button" disabled={fileStorageAvailable !== true} onClick={async () => {
                          try {
                            const result = await apiDownloadAttachment(attachment.id);
                            const url = URL.createObjectURL(result.blob);
                            const anchor = document.createElement("a");
                            anchor.href = url;
                            anchor.download = result.filename;
                            anchor.click();
                            URL.revokeObjectURL(url);
                          } catch (error) {
                            toast.error(error instanceof ApiError ? error.message : "دریافت فایل ناموفق بود.");
                          }
                        }}>{attachment.original_filename}</button>
                        {!isAdmin && selected.status === "draft" && (
                          <button type="button" disabled={fileStorageAvailable !== true} onClick={async () => {
                            try {
                              await apiDeleteAttachment(attachment.id);
                              await refreshSelected(selected.id);
                              toast.success("فایل حذف شد.");
                            } catch (error) {
                              toast.error(error instanceof Error ? error.message : "حذف فایل ناموفق بود.");
                            }
                          }}>حذف</button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : <p>فایلی ضمیمه نشده است.</p>}
              </section>

              {selected.status === "draft" && !isAdmin && (
                <div className={styles.editBox}>
                  <label>عنوان<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={160} /></label>
                  <label>توضیحات<textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={20000} rows={4} /></label>
                  <button type="button" disabled={submitting || !editTitle.trim()} onClick={async () => {
                    setSubmitting(true);
                    try {
                      await apiUpdateReport(selected.id, { title: editTitle, description: editDescription });
                      await refreshSelected(selected.id);
                      await loadReports();
                      toast.success("پیش‌نویس به‌روز شد.");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "ویرایش ناموفق بود.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}>{submitting ? "در حال ذخیره..." : "ذخیره تغییرات"}</button>
                </div>
              )}

              {selected.status === "draft" && !isAdmin && (
                <div className={styles.actions}>
                  {fileStorageAvailable === true ? <label className={styles.uploadButton}>
                    <Upload size={16} />
                    {uploading ? "در حال آپلود..." : "انتخاب و آپلود فایل"}
                    <input type="file" disabled={uploading} onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (file.size > 10 * 1024 * 1024) {
                        toast.error("حداکثر حجم فایل ۱۰ مگابایت است.");
                        return;
                      }
                      setUploading(true);
                      try {
                        await apiUploadReportFile(selected.id, file);
                        await refreshSelected(selected.id);
                        toast.success("فایل آپلود شد.");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "آپلود ناموفق بود.");
                      } finally {
                        setUploading(false);
                        event.target.value = "";
                      }
                    }} />
                  </label> : <span className={styles.uploadDisabled}><Upload size={16} /> آپلود پیوست غیرفعال است</span>}
                  <button type="button" disabled={submitting} onClick={async () => {
                    setSubmitting(true);
                    try {
                      await apiSubmitReport(selected.id);
                      await refreshSelected(selected.id);
                      await loadReports();
                      toast.success("گزارش ارسال شد.");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "ارسال گزارش ناموفق بود.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}>{submitting ? "در حال ارسال..." : "ارسال برای بررسی"}</button>
                </div>
              )}

              {selected.status === "rejected" && !isAdmin && (
                <button type="button" disabled={submitting} onClick={async () => {
                  setSubmitting(true);
                  try {
                    await apiResubmitReport(selected.id);
                    await refreshSelected(selected.id);
                    await loadReports();
                    toast.success("گزارش به حالت اصلاح بازشد.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "بازگشت برای اصلاح ناموفق بود.");
                  } finally {
                    setSubmitting(false);
                  }
                }}>{submitting ? "در حال بازگشت..." : "بازگشت برای اصلاح"}</button>
              )}

              {isAdmin && selected.status === "submitted" && (
                <div className={styles.reviewBox}>
                  <label>
                    توضیح مدیر
                    <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={4000} rows={4} />
                  </label>
                  <div>
                    <button type="button" disabled={submitting || !comment.trim()} onClick={async () => {
                      setSubmitting(true);
                      try {
                        await apiReviewReport(selected.id, "rejected", comment);
                        await refreshSelected(selected.id);
                        await loadReports();
                        toast.success("گزارش برای اصلاح بازگردانده شد.");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "ثبت بررسی ناموفق بود.");
                      } finally {
                        setSubmitting(false);
                      }
                    }}>درخواست اصلاح</button>
                    <button type="button" disabled={submitting || !comment.trim()} onClick={async () => {
                      setSubmitting(true);
                      try {
                        await apiReviewReport(selected.id, "reviewed", comment);
                        await refreshSelected(selected.id);
                        await loadReports();
                        toast.success("گزارش تأیید شد.");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "ثبت تأیید ناموفق بود.");
                      } finally {
                        setSubmitting(false);
                      }
                    }}>تأیید گزارش</button>
                  </div>
                </div>
              )}

              <section className={styles.history}>
                <h3>تاریخچه و توضیحات</h3>
                {selected.comments?.length ? (
                  selected.comments.map((item) => (
                    <article key={item.id}>
                      <strong>{item.author_name}</strong>
                      <time>{formatDate(item.created_at)}</time>
                      <p>{item.body}</p>
                    </article>
                  ))
                ) : <p>توضیح مدیریتی ثبت نشده است.</p>}
                {!isAdmin && (
                  <label>
                    ثبت توضیح کاربر
                    <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={4000} rows={3} />
                  </label>
                )}
                {!isAdmin && comment.trim() && (
                  <button type="button" disabled={submitting} onClick={async () => {
                    setSubmitting(true);
                    try {
                      await apiAddReportComment(selected.id, comment);
                      await refreshSelected(selected.id);
                      setComment("");
                      toast.success("توضیح ثبت شد.");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "ثبت توضیح ناموفق بود.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}>ثبت توضیح</button>
                )}
              </section>
            </article>
          )}
        </div>
      )}

      {createOpen && (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCreateOpen(false);
        }}>
          <form className={styles.modal} onSubmit={async (event) => {
            event.preventDefault();
            if (!title.trim() || submitting) return;
            setSubmitting(true);
            try {
              const response = await apiCreateReport(title, description);
              await loadReports();
              setSelectedId(response.data.id);
              setCreateOpen(false);
              setTitle("");
              setDescription("");
              toast.success("پیش‌نویس گزارش ساخته شد.");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "ساخت گزارش ناموفق بود.");
            } finally {
              setSubmitting(false);
            }
          }}>
            <header><div><span>گزارش کار</span><h2>گزارش جدید</h2></div><button type="button" onClick={() => setCreateOpen(false)}><X size={17} /></button></header>
            <label>عنوان<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required /></label>
            <label>توضیحات<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={20000} rows={6} /></label>
            <button type="submit" disabled={submitting || !title.trim()}>{submitting ? "در حال ذخیره..." : "ساخت پیش‌نویس"}</button>
          </form>
        </div>
      )}
    </section>
  );
}
