import re

filepath = r"c:\missing person antigravity\safevision-ai\src\components\forms\ReviewReportModal.tsx"
with open(filepath, "r", encoding="utf-8") as f:
    content = f.read()

# Remove executeMatchActions import
content = content.replace("import { executeMatchActions } from '@/services/ai/matchingEngine';\n", "")

# Replace handleVerify
old_handle_verify = """  async function handleVerify() {
    if (!report) return;
    setSaving(true);
    try {
      const res = await api.reports.update(report.id, { status: 'reviewed', review_notes: notes });
      if (res.error) throw res.error;

      // If this was a review_needed or unidentified, now execute match actions
      if (report.detected_person_id) {
        await executeMatchActions(report, {
          match_status: 'matched',
          ai_confidence: report.ai_confidence,
          detected_person_id: report.detected_person_id,
          detected_person_name: matchedPerson?.full_name || 'Unknown',
          nearest_station_id: report.nearest_station_id,
        });
      }

      await logActivity({
        action: 'report_reviewed',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: `Reviewed and verified public report matching ${matchedPerson?.full_name || 'unknown target'}`,
      });
      await notifyReportReviewed(report.id);

      addToast('Report verified — alert dispatched to station', 'success');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to verify report', 'error');
    } finally {
      setSaving(false);
    }
  }"""

new_handle_verify = """  async function handleVerify() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.confirm(report.id, notes);
        if (res.error) throw res.error;
        addToast('Review confirmed — investigation updated', 'success');
      } else {
        const res = await api.reports.update(report.id, { status: 'reviewed', review_notes: notes });
        if (res.error) throw res.error;
        addToast('Report verified', 'success');
      }

      await logActivity({
        action: 'report_reviewed',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: `Reviewed and verified report matching ${matchedPerson?.full_name || 'unknown target'}`,
      });
      await notifyReportReviewed(report.id);

      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to verify report', 'error');
    } finally {
      setSaving(false);
    }
  }"""

content = content.replace(old_handle_verify, new_handle_verify)

# Replace handleReject
old_handle_reject = """  async function handleReject() {
    if (!report) return;
    setSaving(true);
    try {
      const res = await api.reports.update(report.id, { status: 'rejected', review_notes: notes });
      if (res.error) throw res.error;
      
      await logActivity({
        action: 'report_rejected',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: 'Report rejected as false positive',
      });
      
      addToast('Report rejected as false positive', 'warning');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to reject report', 'error');
    } finally {
      setSaving(false);
    }
  }"""

new_handle_reject = """  async function handleReject() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.reject(report.id, notes);
        if (res.error) throw res.error;
      } else {
        const res = await api.reports.update(report.id, { status: 'rejected', review_notes: notes });
        if (res.error) throw res.error;
      }
      
      await logActivity({
        action: 'report_rejected',
        userId: user?.uid,
        targetType: 'public_report',
        targetId: report.id,
        details: 'Report rejected as false positive',
      });
      
      addToast('Report rejected as false positive', 'warning');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to reject report', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleRestore() {
    if (!report) return;
    setSaving(true);
    try {
      if (isReview) {
        const res = await api.reviewReports.restore(report.id);
        if (res.error) throw res.error;
      } else {
        const res = await api.reports.update(report.id, { status: 'pending' });
        if (res.error) throw res.error;
      }
      
      addToast('Report restored successfully', 'success');
      onSuccess?.();
      onClose();
      setNotes('');
    } catch (err: any) {
      addToast(err.message || 'Failed to restore report', 'error');
    } finally {
      setSaving(false);
    }
  }"""

content = content.replace(old_handle_reject, new_handle_reject)

# Update handleDelete
old_handle_delete = """    try {
      // Delegate entire deletion process to FastAPI via api.reports.delete"""

new_handle_delete = """    try {
      if (isReview) {
        addToast('Review reports cannot be deleted directly here.', 'error');
        setSaving(false);
        return;
      }
      
      // Delegate entire deletion process to FastAPI via api.reports.delete"""

content = content.replace(old_handle_delete, new_handle_delete)

# Update Actions buttons
old_actions = """          <div>
            <button onClick={handleDelete} disabled={saving} className="px-5 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Delete
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Cancel
            </button>
            {report.status !== 'reviewed' && (
              <button onClick={handleReject} disabled={saving} className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                Reject
              </button>
            )}
            {report.status !== 'reviewed' && (
              <button onClick={handleVerify} disabled={saving} className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-green-500/20 disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                {isReview ? 'Confirm Match & Alert' : 'Verify Report'}
              </button>
            )}
          </div>"""

new_actions = """          <div>
            {!isReview && (
              <button onClick={handleDelete} disabled={saving} className="px-5 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors">
              Cancel
            </button>
            
            {report.status === 'rejected' && (
              <button onClick={handleRestore} disabled={saving} className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                Restore Report
              </button>
            )}

            {report.status !== 'reviewed' && report.status !== 'rejected' && report.status !== 'resolved' && (
              <>
                <button onClick={handleReject} disabled={saving} className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                  Reject
                </button>
                <button onClick={handleVerify} disabled={saving} className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-lg shadow-green-500/20 disabled:opacity-50">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  {isReview ? 'Confirm Match & Alert' : 'Verify Report'}
                </button>
              </>
            )}
          </div>"""

content = content.replace(old_actions, new_actions)

with open(filepath, "w", encoding="utf-8") as f:
    f.write(content)
print("Updated ReviewReportModal.tsx successfully")
