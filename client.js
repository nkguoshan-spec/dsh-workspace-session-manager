/**
 * Browser half of the workspace session manager.
 *
 * The Host endpoint owns all reads and deletions. This module only renders the
 * selection dialog, asks for a fresh preview, and submits the confirmed ids.
 */
window.__ModuleLoader__.load({
  id: '@local/workspace-session-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'workspaceSessionManager'
    const API = '/api/workspace-session-manager'

    const EN = {
      title: 'Workspace session manager',
      subtitle: 'Select workspace sessions to permanently delete.',
      confirmSubtitle: 'Review the sessions and their artifacts before deleting.',
      menuManage: 'Batch manage',
      menuDelete: 'Delete session',
      menuDeleteFailed: 'Could not delete this session.',
      menuDeleteUnavailable: 'The current session cannot be deleted, or the current session is not ready yet. Nothing was deleted.',
      batchHeading: 'Batch manage',
      batchHint: 'Click a session to select it. Hold and drag down to select a range.',
      batchExit: 'Exit batch manage',
      batchEmpty: 'No sessions to manage',
      batchEmptyHint: 'Create a session in a workspace, then try again.',
      batchFooterLabel: 'Batch actions',
      batchSelected: '{count} selected',
      batchArchive: 'Archive',
      batchDelete: 'Delete',
      batchArchiveTitle: 'Archive selected sessions?',
      batchArchiveDesc: 'This archives {count} session(s). Logs, attachments, and workspace files are not deleted. You can restore them from Archive later.',
      batchArchiveConfirm: 'Archive {count}',
      batchArchivePending: 'Archiving sessions…',
      batchArchiveSuccess: 'Archived {count} session(s). Refreshing to synchronize the sidebar…',
      batchArchiveFailed: 'Could not archive the selected sessions.',
      batchCurrentArchiveOnly: 'Current · archive only',
      batchArchiveUnavailable: 'The selection contains a running session or running work and cannot be archived together.',
      batchDeleteUnavailable: 'The current session or a running session cannot be deleted. Deselect it first.',
      modeRegion: 'Session selection',
      modeSelectedCount: '{count} selected',
      modeChecking: 'Checking session status…',
      modeStale: 'Status could not be refreshed: {message}',
      modeRetry: 'Retry',
      modeHint: 'Row status is guidance only. Everything is checked again before deletion.',
      modePreviewDelete: 'Preview and delete ({count})',
      modeExit: 'Exit selection',
      statusSelectable: 'Available to review',
      statusSelectableDetail: 'You can review this session for deletion. Everything is checked again before confirmation.',
      statusSelected: 'Selected for review',
      statusSelectedDetail: 'This session will be included in the deletion preview. Use the “Selected” row action to clear it.',
      statusCurrent: 'Current session',
      statusRunning: 'Running',
      statusDescendantRunning: 'Subagent running',
      statusBlocked: 'Not available',
      statusPending: 'Checking status',
      statusPendingDetail: 'This session will become selectable after its status is checked.',
      rowSelect: 'Select session: {title}',
      rowDeselect: 'Deselect session: {title}',
      rowSelectBlocked: 'Cannot select “{title}”: {reason}',
      rowSelectPending: 'Checking whether “{title}” can be selected',
      rowActionSelect: 'Select',
      rowActionSelected: 'Selected',
      close: 'Close',
      selectAll: 'Select all available',
      selectedCount: 'Selected {count} / {total}',
      loading: 'Loading workspace sessions…',
      loadFailed: 'Could not load workspace sessions.',
      retry: 'Retry',
      refreshPage: 'Refresh page',
      noSessions: 'No workspace sessions',
      noSessionsHint: 'Create a session in a workspace, then return here.',
      ungrouped: 'No workspace',
      unnamed: 'Untitled session',
      updatedAt: 'Updated {date}',
      children: '{count} related',
      badgeLive: 'Loaded',
      badgeRunning: 'Running',
      badgeArchived: 'Archived',
      badgePinned: 'Pinned',
      badgeBlank: 'Blank',
      reasonCurrent: 'This is the current session. Switch to another session, then come back to delete it.',
      reasonLive: 'This session is still in memory and could not be released safely.',
      reasonRunning: 'This session is running.',
      reasonDescendantLive: 'A related subagent or side conversation is still open.',
      reasonDescendantRunning: 'A related subagent is still running.',
      reasonNotFound: 'This session no longer exists. Refresh the list.',
      reasonStorageUnavailable: 'This session uses a storage backend that this plugin cannot delete safely.',
      reasonUnsafeStoragePath: 'The session directory failed a safety check.',
      reasonUnsupportedStorage: 'The selected sessions use different storage roots.',
      reasonUnreadableLog: 'The log could not be read, so its artifacts cannot be identified safely.',
      reasonUnknown: 'This session cannot be deleted right now.',
      cancel: 'Cancel',
      deleteSelected: 'Delete selected ({count})',
      previewing: 'Checking what will be removed…',
      previewFailed: 'Could not build the deletion preview.',
      back: 'Back',
      warningTitle: 'This cannot be undone.',
      warningBody: 'Only the items listed below are removed. Other sessions, unlisted workspace files, and workspace folders themselves are kept.',
      summarySessions: 'Sessions',
      summarySessionsDetail: '{roots} selected · {related} related also removed',
      summaryLogs: 'Session records',
      summaryLogsDetail: '{files} files · {size}',
      summaryAttachments: 'Attachments & spill',
      summaryAttachmentsDetail: '{attachments} attachments · {spill} spill files',
      summaryDeliverables: 'Workspace deliverables',
      summaryDeliverablesDetail: '{count} files · {size}',
      willRemove: 'Will be removed',
      itemSessionRecords: 'Logs, projection cache, and workspace links for {count} session(s)',
      itemSessionLogs: '{files} log files · {size}',
      itemRelatedSessions: 'Related subagents and side conversations included: {count}',
      itemAttachments: 'Attachments used only by these sessions: {count} ({size})',
      itemSpill: 'Session spill files: {count} ({size})',
      itemSharedAttachments: 'Kept: {count} attachment(s) are also used by other sessions.',
      itemAttachmentsUnavailable: 'Kept: {count} attachment(s) are missing or could not be inspected safely.',
      itemUnverified: 'Some other session logs could not be read, so attachments and deliverables were kept conservatively.',
      deliverableHeading: 'Workspace deliverables',
      deliverableOption: 'Also delete workspace deliverables ({count})',
      deliverableHint: 'These files were declared with present. Only regular files inside a workspace are eligible. Clear this option to keep them.',
      noDeliverables: 'These sessions declared no deletable workspace deliverables.',
      deliverablesReadyLabel: '{count} file(s) · {size}',
      keepSharedDeliverables: 'Kept: {count} declared file(s) are also declared by other sessions.',
      keepOutsideDeliverables: 'Kept: {count} declared file(s) are outside registered workspaces.',
      keepUnsafeDeliverables: 'Kept: {count} declared path(s) are missing, are not regular files, or could not be inspected.',
      blockersTitle: 'Cannot delete yet',
      blockersHint: 'Nothing was changed. Go back and deselect these sessions.',
      confirmDeleteCount: 'Permanently delete ({count})',
      deleting: 'Deleting sessions and artifacts…',
      deletingHint: 'Keep this window open. Do not close the app while files are being removed.',
      successTitle: 'Sessions deleted',
      successBody: '{count} session(s) and their selected artifacts were removed.',
      removedSummary: '{logs} session logs · {attachments} attachments · {spill} spill files · {deliverables} deliverables',
      refreshing: 'Refreshing the page to update the sidebar…',
      refreshNow: 'Refresh now',
      partialTitle: 'Deletion finished with problems',
      partialBody: 'Some sessions or artifacts could not be removed. Review the details below.',
      failedTitle: 'Sessions that failed',
      warningsTitle: 'Cleanup warnings',
      failedSessionDetails: 'Details: {message}',
      warningSessionLogRemoveFailed: 'Session log could not be removed',
      warningSessionLogStillPresent: 'Session log is still present after removal',
      warningAttachmentRemoveFailed: 'Attachment could not be removed',
      warningSpillRemoveFailed: 'Temporary spill file could not be removed',
      warningDeliverableNotRegularFile: 'A changed or non-regular deliverable was skipped',
      warningDeliverableRemoveFailed: 'Deliverable could not be removed',
      warningProjectionCacheRemoveFailed: 'Projection cache entry could not be removed',
      warningWorkspaceLinkRemoveFailed: 'Workspace link could not be removed',
      warningPinRemoveFailed: 'Pin mark could not be removed',
      warningArchiveMarkRemoveFailed: 'Archive mark could not be removed',
      warningOther: 'Cleanup issue',
      closeResult: 'Close',
      unknownError: 'An unexpected error occurred.',
      networkError: 'The request did not complete. Refresh the list to check what changed.',
      requestFailed: 'The request failed.',
    }

    const ZH = {
      title: '工作区会话管理',
      subtitle: '勾选工作区会话，永久删除会话及其产物。',
      confirmSubtitle: '删除前请核对会话与将一并清理的产物。',
      menuManage: '批量管理',
      menuDelete: '删除会话',
      menuDeleteFailed: '无法删除该会话。',
      menuDeleteUnavailable: '当前会话不可删除，或尚未确认当前会话；未执行删除。',
      batchHeading: '批量管理',
      batchHint: '左键点击选中或取消；按住并向下拖动可连续选择。',
      batchExit: '退出批量管理',
      batchEmpty: '没有可批量管理的会话',
      batchEmptyHint: '请先在工作区中创建会话，然后再试。',
      batchFooterLabel: '批量操作',
      batchSelected: '已选 {count} 个',
      batchArchive: '归档',
      batchDelete: '删除',
      batchArchiveTitle: '归档所选会话？',
      batchArchiveDesc: '将归档 {count} 个会话，不会删除日志、附件或工作区文件。归档后可稍后从归档中恢复。',
      batchArchiveConfirm: '确认归档（{count}）',
      batchArchivePending: '正在归档会话…',
      batchArchiveSuccess: '已归档 {count} 个会话，正在刷新以同步侧栏…',
      batchArchiveFailed: '所选会话未能全部归档。',
      batchCurrentArchiveOnly: '当前会话 · 仅可归档',
      batchArchiveUnavailable: '所选内容包含运行中的会话或任务，不能一起归档。',
      batchDeleteUnavailable: '当前会话或运行中的会话不可删除，请先取消选择。',
      modeRegion: '会话选择',
      modeSelectedCount: '已选 {count} 个会话',
      modeChecking: '正在校验会话状态…',
      modeStale: '状态未能刷新：{message}',
      modeRetry: '重试',
      modeHint: '列表状态仅供选择参考，删除前会重新校验全部内容。',
      modePreviewDelete: '预览并删除（{count}）',
      modeExit: '退出选择',
      statusSelectable: '可选择',
      statusSelectableDetail: '可进入删除预览；确认前会重新校验全部内容。',
      statusSelected: '已选，待预览',
      statusSelectedDetail: '该会话会进入删除预览；点击行快捷动作中的“已选”可取消选择。',
      statusCurrent: '当前会话',
      statusRunning: '运行中',
      statusDescendantRunning: '子任务运行中',
      statusBlocked: '不可选择',
      statusPending: '状态待校验',
      statusPendingDetail: '校验会话状态后才能选择。',
      rowSelect: '选择会话：{title}',
      rowDeselect: '取消选择会话：{title}',
      rowSelectBlocked: '不可选择“{title}”：{reason}',
      rowSelectPending: '正在校验“{title}”是否可选择',
      rowActionSelect: '选择',
      rowActionSelected: '已选',
      close: '关闭',
      selectAll: '全选可删除会话',
      selectedCount: '已选 {count} / {total}',
      loading: '正在加载工作区会话…',
      loadFailed: '无法加载工作区会话。',
      retry: '重试',
      refreshPage: '刷新页面',
      noSessions: '没有工作区会话',
      noSessionsHint: '请先在工作区中创建一个会话，然后回到这里。',
      ungrouped: '未归属工作区',
      unnamed: '未命名会话',
      updatedAt: '更新于 {date}',
      children: '含 {count} 个子会话',
      badgeLive: '已加载',
      badgeRunning: '运行中',
      badgeArchived: '已归档',
      badgePinned: '已置顶',
      badgeBlank: '空白',
      reasonCurrent: '这是当前会话。请先切换到其他会话，再回来删除。',
      reasonLive: '会话仍在内存中，且无法安全释放。',
      reasonRunning: '该会话正在运行。',
      reasonDescendantLive: '其子代理或旁支会话仍在打开。',
      reasonDescendantRunning: '其子代理仍在运行。',
      reasonNotFound: '该会话已不存在，请刷新列表。',
      reasonStorageUnavailable: '该会话使用的存储后端无法由本插件安全删除。',
      reasonUnsafeStoragePath: '会话目录未通过安全检查。',
      reasonUnsupportedStorage: '所选会话使用了不同的存储根目录。',
      reasonUnreadableLog: '无法读取会话日志，因此不能安全识别其产物。',
      reasonUnknown: '该会话目前无法删除。',
      cancel: '取消',
      deleteSelected: '删除所选（{count}）',
      previewing: '正在检查将删除的内容…',
      previewFailed: '无法生成删除预览。',
      back: '返回',
      warningTitle: '此操作不可撤销。',
      warningBody: '只删除下面明确列出的内容；其他会话、未列出的工作区文件以及工作区目录都会保留。',
      summarySessions: '会话',
      summarySessionsDetail: '已选 {roots} 个 · 同时删除 {related} 个相关会话',
      summaryLogs: '会话记录',
      summaryLogsDetail: '{files} 个文件 · {size}',
      summaryAttachments: '附件与临时文件',
      summaryAttachmentsDetail: '{attachments} 个附件 · {spill} 个临时文件',
      summaryDeliverables: '工作区交付文件',
      summaryDeliverablesDetail: '{count} 个文件 · {size}',
      willRemove: '将删除',
      itemSessionRecords: '{count} 个会话的日志、投影缓存与工作区关联记录',
      itemSessionLogs: '{files} 个日志文件 · {size}',
      itemRelatedSessions: '包含 {count} 个相关子代理或旁支会话',
      itemAttachments: '仅属于这些会话的附件：{count} 个（{size}）',
      itemSpill: '会话临时落盘文件：{count} 个（{size}）',
      itemSharedAttachments: '已保留：{count} 个附件同时被其他会话使用。',
      itemAttachmentsUnavailable: '已保留：{count} 个附件缺失或未能安全检查。',
      itemUnverified: '部分其他会话日志无法读取，因此保守保留了相关附件与交付文件。',
      deliverableHeading: '工作区交付文件',
      deliverableOption: '同时删除工作区交付文件（{count}）',
      deliverableHint: '这些是会话通过 present 声明的文件；只删除工作区内的普通文件。取消勾选即可保留它们。',
      noDeliverables: '这些会话没有可删除的工作区交付文件。',
      deliverablesReadyLabel: '{count} 个文件 · {size}',
      keepSharedDeliverables: '已保留：{count} 个声明文件同时被其他会话声明。',
      keepOutsideDeliverables: '已保留：{count} 个声明文件位于已登记工作区之外。',
      keepUnsafeDeliverables: '已保留：{count} 个声明路径缺失、不是普通文件或无法检查。',
      blockersTitle: '暂时无法删除',
      blockersHint: '尚未改动任何内容。请返回并取消勾选这些会话。',
      confirmDeleteCount: '确认永久删除（{count}）',
      deleting: '正在删除会话与产物…',
      deletingHint: '请保持窗口打开，文件移除期间不要关闭应用。',
      successTitle: '会话已删除',
      successBody: '已删除 {count} 个会话及其所选产物。',
      removedSummary: '{logs} 个会话日志 · {attachments} 个附件 · {spill} 个临时文件 · {deliverables} 个交付文件',
      refreshing: '正在刷新页面以同步侧栏…',
      refreshNow: '立即刷新',
      partialTitle: '删除完成，但有部分问题',
      partialBody: '部分会话或产物未能删除，请查看下方详情。',
      failedTitle: '未能删除的会话',
      warningsTitle: '清理警告',
      failedSessionDetails: '详情：{message}',
      warningSessionLogRemoveFailed: '会话日志未能删除',
      warningSessionLogStillPresent: '会话日志在删除后仍然存在',
      warningAttachmentRemoveFailed: '附件未能删除',
      warningSpillRemoveFailed: '临时落盘文件未能删除',
      warningDeliverableNotRegularFile: '已跳过发生变化或不再是普通文件的交付路径',
      warningDeliverableRemoveFailed: '交付文件未能删除',
      warningProjectionCacheRemoveFailed: '投影缓存条目未能删除',
      warningWorkspaceLinkRemoveFailed: '工作区关联记录未能移除',
      warningPinRemoveFailed: '置顶标记未能移除',
      warningArchiveMarkRemoveFailed: '归档标记未能移除',
      warningOther: '清理问题',
      closeResult: '关闭',
      unknownError: '发生了意外错误。',
      networkError: '请求未完成，请刷新列表确认当前状态。',
      requestFailed: '请求失败。',
    }

    const CSS = `
.wsm-sr{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
.wsm-mode-bar{position:fixed;z-index:1050;left:50%;bottom:24px;transform:translateX(-50%);display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-overlay);box-shadow:0 12px 36px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;pointer-events:auto}
.wsm-mode-summary{display:flex;flex-direction:column;gap:1px;min-width:0;max-width:440px}
.wsm-mode-count{font-weight:600;white-space:nowrap}
.wsm-mode-note{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.wsm-mode-error{font-size:11px;line-height:16px;color:var(--dsw-alias-state-warn-primary);overflow-wrap:anywhere}
.wsm-mode-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.wsm-batch{display:flex;flex-direction:column;height:100%;height:100cqh;min-height:0;box-sizing:border-box;background:var(--dsw-specific-sidebar-fill);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.wsm-batch-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex:none;padding:12px 12px 8px}
.wsm-batch-heading{display:flex;flex-direction:column;gap:2px;min-width:0}
.wsm-batch-title{font-size:14px;line-height:22px;font-weight:600}
.wsm-batch-hint{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.wsm-batch-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:0 6px 8px;user-select:none}
.wsm-batch-group{display:flex;flex-direction:column;gap:2px;margin-top:8px}
.wsm-batch-group-title{padding:4px 8px;font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsm-batch-row{box-sizing:border-box;display:flex;align-items:center;gap:8px;min-height:32px;padding:0 8px;border:1px solid transparent;border-radius:8px;color:var(--dsw-alias-label-primary);cursor:pointer;outline:none}
.wsm-batch-row:hover{background:var(--dsw-alias-bg-layer-1)}
.wsm-batch-row-selected{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 32%,transparent)}
.wsm-batch-row-selected:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent)}
.wsm-batch-row-unavailable{cursor:not-allowed;color:var(--dsw-alias-label-secondary)}
.wsm-batch-row-unavailable:hover{background:transparent}
.wsm-batch-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.wsm-batch-checkbox{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none;color:var(--dsw-alias-brand-primary)}
.wsm-batch-row-unavailable .wsm-batch-checkbox{color:var(--dsw-alias-state-warn-primary)}
.wsm-batch-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsm-batch-blocked{flex:none;font-size:11px;line-height:16px;color:var(--dsw-alias-state-warn-primary);white-space:nowrap}
.wsm-batch-note{flex:none;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.wsm-batch-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:32px 16px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.wsm-batch-state-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}
.wsm-batch-alert{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 6px 6px;padding:8px 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,var(--dsw-alias-border-l1));border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:11px;line-height:16px;color:var(--dsw-alias-state-warn-primary);overflow-wrap:anywhere}
.wsm-batch-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none;width:100%;box-sizing:border-box;padding:10px 12px 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.wsm-batch-count{min-width:0;font-size:12px;line-height:18px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wsm-batch-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:none}
.wsm-batch-actions .wsm-btn{height:30px;padding:0 10px}
.wsm-batch-exit{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none}
.wsm-batch-exit:hover{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.wsm-batch button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.wsm-mode-bar button:focus-visible,.wsm-row-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.wsm-row-toggle{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:24px;height:24px;margin:0;padding:0 6px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;font-weight:600;white-space:nowrap;cursor:pointer;flex:none}
.wsm-row-toggle-available{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary)}
.wsm-row-toggle-available:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,var(--dsw-alias-bg-layer-1))}
.wsm-row-toggle-selected{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.wsm-row-toggle-selected svg{color:var(--dsw-alias-brand-primary)}
.wsm-row-toggle-selected:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary))}
.wsm-row-toggle-blocked{width:24px;padding:0;border-color:transparent;background:transparent;color:var(--dsw-alias-state-warn-primary)}
.wsm-row-toggle:disabled{cursor:not-allowed;opacity:.85}
.wsm-selected-badge{display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 6px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:11px;line-height:16px;font-weight:600;white-space:nowrap;flex:none}
.wsm-row-status{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none}
.wsm-tone-success{color:var(--dsw-alias-state-success-primary)}
.wsm-tone-available{color:var(--dsw-alias-brand-primary)}
.wsm-tone-selected{color:var(--dsw-alias-brand-primary)}
.wsm-tone-current{color:var(--dsw-alias-brand-primary)}
.wsm-tone-running{color:var(--dsw-alias-state-error-primary)}
.wsm-tone-warn{color:var(--dsw-alias-state-warn-primary)}
.wsm-tone-muted{color:var(--dsw-alias-label-secondary)}
.wsm-hover-status{display:flex;align-items:flex-start;gap:6px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsm-hover-status strong{display:block;font-weight:600;color:var(--dsw-alias-label-primary)}
.wsm-hover-status span{display:block;overflow-wrap:anywhere}
.wsm-dialog button:focus-visible,.wsm-dialog input:focus-visible,.wsm-dialog a:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.wsm-root{position:fixed;inset:0;z-index:1100;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;pointer-events:auto;color:var(--dsw-alias-label-primary)}
.wsm-mask{position:absolute;inset:0;background:var(--dsw-alias-bg-base);opacity:.72;backdrop-filter:blur(3px)}
.wsm-dialog{position:relative;z-index:1;display:flex;flex-direction:column;width:min(820px,100%);max-height:min(820px,100%);min-height:280px;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:18px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 24px 64px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);outline:none;font:inherit}
.wsm-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex:none;padding:22px 24px 16px}
.wsm-heading{display:flex;flex-direction:column;gap:4px;min-width:0}
.wsm-title-row{display:flex;align-items:center;gap:9px}
.wsm-title-icon{display:inline-flex;color:var(--dsw-alias-brand-primary);flex:none}
.wsm-title{margin:0;font-size:18px;line-height:26px;font-weight:600;letter-spacing:0}
.wsm-subtitle{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wsm-icon-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.wsm-icon-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.wsm-icon-btn:disabled{opacity:.4;cursor:not-allowed}
.wsm-body{display:flex;flex-direction:column;gap:16px;flex:1 1 auto;min-height:0;overflow:auto;padding:0 24px 18px}
.wsm-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.wsm-toolbar-count{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsm-check{display:inline-flex;align-items:center;gap:8px;font-size:13px;line-height:20px;cursor:pointer;user-select:none;min-width:0}
.wsm-check input{box-sizing:border-box;width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer;flex:none}
.wsm-check input:disabled{cursor:not-allowed;opacity:.45}
.wsm-groups{display:flex;flex-direction:column;gap:18px}
.wsm-group{display:flex;flex-direction:column;gap:6px;min-width:0}
.wsm-group-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:0 2px}
.wsm-group-title-wrap{display:flex;flex-direction:column;gap:1px;min-width:0}
.wsm-group-title{font-size:14px;line-height:22px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsm-group-path{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsm-group-count{flex:none;font-size:12px;line-height:22px;color:var(--dsw-alias-label-secondary)}
.wsm-rows{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.wsm-row{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);cursor:pointer;min-width:0}
.wsm-row:last-child{border-bottom:0}
.wsm-row:hover{background:var(--dsw-alias-bg-layer-2)}
.wsm-row-selected{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.wsm-row-disabled{cursor:not-allowed}
.wsm-row-disabled:hover{background:var(--dsw-alias-bg-layer-1)}
.wsm-row-disabled .wsm-row-title{color:var(--dsw-alias-label-secondary)}
.wsm-row-disabled input[type=checkbox]{opacity:.45;cursor:not-allowed}
.wsm-row input[type=checkbox]{margin-top:2px}
.wsm-row-info{display:flex;flex-direction:column;gap:4px;flex:1 1 auto;min-width:0}
.wsm-row-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.wsm-row-title{font-size:13px;line-height:20px;font-weight:500;overflow-wrap:anywhere}
.wsm-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;font-size:11px;line-height:16px;white-space:nowrap;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-base)}
.wsm-badge-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1))}
.wsm-badge-run{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-border-l1))}
.wsm-row-meta{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);min-width:0}
.wsm-row-id{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;opacity:.8}
.wsm-row-reason{flex:none;max-width:250px;padding:2px 7px;border-radius:6px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);font-size:12px;line-height:18px;font-weight:500;color:var(--dsw-alias-label-primary);text-align:right}
.wsm-empty,.wsm-error,.wsm-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:48px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}
.wsm-empty-title{font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}
.wsm-error{color:var(--dsw-alias-state-error-primary)}
.wsm-error-detail{max-width:620px;overflow-wrap:anywhere;white-space:pre-wrap}
.wsm-spinner{width:18px;height:18px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:wsm-spin .85s linear infinite;flex:none}
.wsm-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:none;padding:14px 24px 18px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.wsm-footer-status{min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsm-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.wsm-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 14px;border:1px solid transparent;border-radius:9px;font:inherit;font-size:13px;line-height:20px;font-weight:500;white-space:nowrap;cursor:pointer;color:var(--dsw-alias-label-primary);background:transparent}
.wsm-btn:disabled{opacity:.42;cursor:not-allowed}
.wsm-btn-outline{border-color:var(--dsw-alias-border-l2)}
.wsm-btn-outline:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.wsm-btn-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.wsm-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary))}
.wsm-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.wsm-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}
.wsm-btn-danger-solid{border-color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.wsm-btn-danger-solid:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 86%,var(--dsw-alias-label-primary))}
.wsm-callout{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);font-size:13px;line-height:20px}
.wsm-callout-icon{flex:none;margin-top:1px}
.wsm-callout-danger{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1))}
.wsm-callout-warn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,var(--dsw-alias-border-l1))}
.wsm-callout-success{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,var(--dsw-alias-border-l1))}
.wsm-callout-danger>.wsm-callout-icon{color:var(--dsw-alias-state-error-primary)}
.wsm-callout-warn>.wsm-callout-icon{color:var(--dsw-alias-state-warn-primary)}
.wsm-callout-success>.wsm-callout-icon{color:var(--dsw-alias-state-success-primary)}
.wsm-callout-title{font-weight:600}
.wsm-callout-body{color:var(--dsw-alias-label-primary);margin-top:2px}
.wsm-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.wsm-summary-card{display:flex;flex-direction:column;gap:2px;padding:11px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0}
.wsm-summary-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsm-summary-value{font-size:14px;line-height:22px;font-weight:600;overflow-wrap:anywhere}
.wsm-summary-detail{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.wsm-section{display:flex;flex-direction:column;gap:8px;min-width:0}
.wsm-section-title{margin:0;font-size:13px;line-height:20px;font-weight:600}
.wsm-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;font-size:13px;line-height:20px}
.wsm-list li{display:flex;align-items:flex-start;gap:8px}
.wsm-dot{flex:none;width:5px;height:5px;margin-top:7px;border-radius:50%;background:var(--dsw-alias-label-secondary)}
.wsm-note{font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary);margin:0}
.wsm-sub{display:block;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsm-deliverable-box{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.wsm-file-list{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none;max-height:180px;overflow:auto}
.wsm-file-list li{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;font-size:12px;line-height:18px;min-width:0}
.wsm-file-path{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;overflow-wrap:anywhere;min-width:0;color:var(--dsw-alias-label-primary)}
.wsm-file-size{flex:none;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.wsm-progress{display:flex;flex-direction:column;align-items:center;gap:10px;padding:40px 16px 32px;text-align:center}
.wsm-progress-title{display:flex;align-items:center;gap:10px;font-size:15px;line-height:24px;font-weight:600}
.wsm-progress-note{max-width:480px;margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wsm-progressbar{width:min(420px,100%);height:4px;border-radius:999px;background:var(--dsw-alias-border-l1);overflow:hidden;position:relative}
.wsm-progressbar span{position:absolute;top:0;bottom:0;width:38%;border-radius:inherit;background:var(--dsw-alias-brand-primary);animation:wsm-slide 1.15s ease-in-out infinite}
@keyframes wsm-spin{to{transform:rotate(360deg)}}
@keyframes wsm-slide{0%{left:-40%}100%{left:100%}}
.wsm-result{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 0 8px;text-align:center}
.wsm-result-icon{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;background:var(--dsw-alias-bg-layer-1)}
.wsm-result-icon-success{color:var(--dsw-alias-state-success-primary)}
.wsm-result-icon-warn{color:var(--dsw-alias-state-warn-primary)}
.wsm-result-title{margin:0;font-size:17px;line-height:26px;font-weight:600}
.wsm-result-body{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.wsm-report-list{width:100%;display:flex;flex-direction:column;gap:6px;margin:4px 0 0;padding:0;list-style:none;text-align:left;font-size:12px;line-height:18px}
.wsm-report-list li{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.wsm-report-error{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.wsm-report-warning{color:var(--dsw-alias-state-warn-primary);overflow-wrap:anywhere}
.wsm-blocker-list{width:100%;display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;text-align:left}
.wsm-blocker-list li{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--dsw-alias-border-l1));border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:18px}
.wsm-blocker-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.wsm-blocker-reason{color:var(--dsw-alias-state-warn-primary);overflow-wrap:anywhere}
.wsm-refreshing{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
@media (max-width:600px){.wsm-root{padding:10px}.wsm-dialog{max-height:100%;border-radius:14px}.wsm-header{padding:16px 16px 12px}.wsm-body{padding:0 16px 14px}.wsm-footer{padding:12px 16px 14px;align-items:flex-start;flex-direction:column}.wsm-actions{width:100%;justify-content:flex-end}.wsm-summary-grid{grid-template-columns:minmax(0,1fr)}.wsm-row{flex-wrap:wrap}.wsm-row-reason{flex:1 1 calc(100% - 26px);max-width:none;margin-left:26px;text-align:left}}
@media (prefers-reduced-motion:reduce){.wsm-spinner{animation:none}.wsm-progressbar span{animation:none;left:31%}}
`

    async function api(action, fields, signal) {
      const response = await fetch(API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...fields }),
        signal,
      })
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new Error(`HTTP ${response.status}`)
      }
      if (payload === null || typeof payload !== 'object') throw new Error(`HTTP ${response.status}`)
      return payload
    }

    function formatBytes(value) {
      const bytes = Number.isFinite(value) && value > 0 ? value : 0
      if (bytes < 1024) return `${Math.round(bytes)} B`
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(/\\.0$/, '')} KB`
      if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\\.0$/, '')} MB`
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(1).replace(/\\.0$/, '')} GB`
    }

    const REASON_KEYS = {
      current: 'reasonCurrent',
      live: 'reasonLive',
      running: 'reasonRunning',
      'descendant-live': 'reasonDescendantLive',
      'descendant-running': 'reasonDescendantRunning',
      'not-found': 'reasonNotFound',
      'storage-unavailable': 'reasonStorageUnavailable',
      'unsafe-storage-path': 'reasonUnsafeStoragePath',
      'unsupported-storage': 'reasonUnsupportedStorage',
      'unreadable-log': 'reasonUnreadableLog',
    }

    const WARNING_KEYS = {
      'session-log-remove-failed': 'warningSessionLogRemoveFailed',
      'session-log-still-present': 'warningSessionLogStillPresent',
      'attachment-remove-failed': 'warningAttachmentRemoveFailed',
      'spill-remove-failed': 'warningSpillRemoveFailed',
      'deliverable-not-regular-file': 'warningDeliverableNotRegularFile',
      'deliverable-remove-failed': 'warningDeliverableRemoveFailed',
      'projection-cache-remove-failed': 'warningProjectionCacheRemoveFailed',
      'workspace-link-remove-failed': 'warningWorkspaceLinkRemoveFailed',
      'pin-remove-failed': 'warningPinRemoveFailed',
      'archive-mark-remove-failed': 'warningArchiveMarkRemoveFailed',
    }

    function reasonText(t, reason) {
      return t(REASON_KEYS[reason] || 'reasonUnknown')
    }

    function warningText(t, code) {
      return t(WARNING_KEYS[code] || 'warningOther')
    }

    function IconChecklist({ size = 20 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
      },
      h('rect', { x: 3, y: 4.5, width: 18, height: 6.5, rx: 2.2, fill: 'currentColor', opacity: 0.9 }),
      h('path', { d: 'M6.1 7.7L7.9 9.5L11.1 6.3', stroke: 'var(--dsw-alias-bg-layer-2)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('rect', { x: 9.3, y: 6.9, width: 8.8, height: 1.7, rx: 0.85, fill: 'var(--dsw-alias-bg-layer-2)' }),
      h('rect', { x: 3, y: 13, width: 14.5, height: 6.5, rx: 2.2, fill: 'currentColor', opacity: 0.55 }),
      h('rect', { x: 5.9, y: 15.1, width: 3.1, height: 2.3, rx: 0.7, stroke: 'var(--dsw-alias-bg-layer-2)', strokeWidth: 1.3 }),
      h('rect', { x: 10.8, y: 15.4, width: 4.5, height: 1.7, rx: 0.85, fill: 'var(--dsw-alias-bg-layer-2)' }),
      h('circle', { cx: 19, cy: 17.8, r: 3.2, fill: 'var(--dsw-alias-state-error-primary)' }),
      h('path', { d: 'M17.4 17.8H20.6', stroke: 'var(--dsw-alias-bg-layer-2)', strokeWidth: 1.4, strokeLinecap: 'round' }))
    }

    function IconClose({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M3.4 3.4L12.6 12.6M12.6 3.4L3.4 12.6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }))
    }

    function IconWarning({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M10 2.7L18 16.4H2L10 2.7Z', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }),
        h('path', { d: 'M10 7.4V11.6', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        h('circle', { cx: 10, cy: 14, r: 0.95, fill: 'currentColor' }))
    }

    function IconSuccess({ size = 22 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.8 }),
        h('path', { d: 'M7.6 12.2L10.6 15.2L16.5 9.3', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IconManageMenu({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 2.2, y: 2.6, width: 11.6, height: 10.8, rx: 2, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'M5 6H11M5 9H9', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('path', { d: 'M9.5 11.2H13', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    function IconDeleteMenu({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M3.2 4.6H12.8M6.1 4.6V3.2H9.9V4.6M4.7 4.6L5.3 12.8H10.7L11.3 4.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M6.8 6.8V10.7M9.2 6.8V10.7', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }))
    }

    function IconSelect({ checked, blocked = false, size = 15 }) {
      if (blocked) {
        return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
          h('circle', { cx: 8, cy: 8, r: 5.4, stroke: 'currentColor', strokeWidth: 1.4 }),
          h('path', { d: 'M4.5 11.5L11.5 4.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }))
      }
      if (checked) {
        return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
          h('rect', { x: 2, y: 2, width: 12, height: 12, rx: 3, fill: 'currentColor' }),
          h('path', { d: 'M4.8 8.1L7 10.3L11.3 5.8', stroke: 'var(--dsw-alias-bg-base)', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
      }
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 2.3, y: 2.3, width: 11.4, height: 11.4, rx: 2.8, stroke: 'currentColor', strokeWidth: 1.4 }))
    }

    function selectionStatus(t, row) {
      if (row === undefined) {
        return { label: t('statusPending'), detail: t('statusPendingDetail'), tone: 'muted', blocked: true }
      }
      if (row.deletable) {
        return { label: t('statusSelectable'), detail: t('statusSelectableDetail'), tone: 'available', blocked: false }
      }
      if (row.blockedReason === 'current') {
        return { label: t('statusCurrent'), detail: reasonText(t, row.blockedReason), tone: 'warn', blocked: true }
      }
      if (row.blockedReason === 'running') {
        return { label: t('statusRunning'), detail: reasonText(t, row.blockedReason), tone: 'running', blocked: true }
      }
      if (row.blockedReason === 'descendant-running') {
        return { label: t('statusDescendantRunning'), detail: reasonText(t, row.blockedReason), tone: 'warn', blocked: true }
      }
      return { label: t('statusBlocked'), detail: reasonText(t, row.blockedReason), tone: 'warn', blocked: true }
    }

    function Checkbox({
      checked, onChange, label, disabled = false, indeterminate = false, title, className = '',
      describedBy, ariaDisabled = false,
    }) {
      const ref = React.useRef(null)
      React.useEffect(() => {
        if (ref.current !== null) ref.current.indeterminate = indeterminate
      }, [indeterminate])
      return h('input', {
        ref,
        type: 'checkbox',
        className,
        checked: checked === true,
        disabled,
        title,
        'aria-label': label,
        'aria-describedby': describedBy,
        'aria-disabled': ariaDisabled ? 'true' : undefined,
        onChange: event => onChange(event.target.checked),
      })
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'workspace-session-manager: dictionaries')
      const t = ctx.locale.bind(NS)

      function useLocaleSnapshot() {
        return React.useSyncExternalStore(
          listener => ctx.locale.subscribe(listener),
          () => ctx.locale.getSnapshot(),
          () => ctx.locale.getSnapshot(),
        )
      }

      const emptySelection = () => ({
        active: false,
        currentRootId: undefined,
        groups: [],
        rowsById: new Map(),
        selected: new Set(),
        dialog: null,
        loaded: false,
        loading: false,
        error: null,
        refreshToken: 0,
      })
      let selectionState = emptySelection()
      const selectionListeners = new Set()
      const publishSelection = () => {
        for (const listener of [...selectionListeners]) listener()
      }
      const updateSelection = update => {
        const next = typeof update === 'function' ? update(selectionState) : update
        if (next === selectionState) return
        selectionState = next
        publishSelection()
      }
      const useSelection = () => React.useSyncExternalStore(listener => {
        selectionListeners.add(listener)
        return () => selectionListeners.delete(listener)
      }, () => selectionState, () => selectionState)

      let disposeBatchSlots = []

      function mountBatchSlot() {
        if (disposeBatchSlots.length > 0) return
        disposeBatchSlots = [ctx.slots.inject('sidebar.workspaces', () => ctx.slots.register({
          name: 'sidebar.workspaces',
          id: 'workspace-session-manager.batch',
          priority: -1,
          label: () => t('batchHeading'),
        }, BatchList)), ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'workspace-session-manager.batch-actions',
          order: 50,
          label: () => t('batchFooterLabel'),
        }, BatchFooter))]
      }

      function unmountBatchSlot() {
        if (disposeBatchSlots.length === 0) return
        const disposers = disposeBatchSlots
        disposeBatchSlots = []
        for (const dispose of disposers) dispose()
      }

      function enterSelection() {
        if (selectionState.active) return
        updateSelection(previous => ({ ...emptySelection(), active: true, currentRootId: previous.currentRootId }))
        mountBatchSlot()
      }

      function exitSelection() {
        if (!selectionState.active) return
        unmountBatchSlot()
        updateSelection(previous => ({ ...emptySelection(), currentRootId: previous.currentRootId }))
      }

      function publishCurrentRootId(currentRootId) {
        updateSelection(previous => previous.currentRootId === currentRootId
          ? previous
          : { ...previous, currentRootId })
      }

      function toggleSelection(sessionId) {
        updateSelection(previous => {
          if (!previous.active) return previous
          const row = previous.rowsById.get(sessionId)
          if (row === undefined || row.archived || row.blank || (row.deletable !== true && row.archivable !== true)) return previous
          const selected = new Set(previous.selected)
          if (selected.has(sessionId)) selected.delete(sessionId)
          else selected.add(sessionId)
          return { ...previous, selected }
        })
      }

      function applySelectionOverview(data) {
        const sourceGroups = Array.isArray(data?.workspaces) ? data.workspaces : []
        const rows = sourceGroups.flatMap(group => Array.isArray(group.sessions) ? group.sessions : [])
        const rowsById = new Map(rows.map(row => [row.sessionId, row]))
        const visibleRows = rows
          .filter(row => (row.deletable === true || row.archivable === true) && row.archived !== true && row.blank !== true)
        const allowed = new Set(visibleRows.map(row => row.sessionId))
        const visibleIds = new Set(rows
          .filter(row => row.archived !== true && row.blank !== true)
          .map(row => row.sessionId))
        const groups = sourceGroups.map((group, index) => ({
          key: String(group.workspaceId ?? index),
          title: group.title || group.path || t('ungrouped'),
          sessionIds: (Array.isArray(group.sessions) ? group.sessions : [])
            .map(row => row.sessionId)
            .filter(id => visibleIds.has(id)),
        }))
        updateSelection(previous => {
          if (!previous.active) return previous
          const selected = new Set([...previous.selected].filter(id => allowed.has(id)))
          return {
            ...previous,
            groups,
            rowsById,
            selected,
            loaded: true,
            loading: false,
            error: null,
          }
        })
      }

      function setSelectionLoading() {
        updateSelection(previous => previous.active && !previous.loading
          ? { ...previous, loading: true }
          : previous)
      }

      function setSelectionError(message) {
        updateSelection(previous => previous.active
          ? { ...previous, loading: false, error: message || t('requestFailed') }
          : previous)
      }

      function retrySelection() {
        updateSelection(previous => previous.active
          ? { ...previous, error: null, refreshToken: previous.refreshToken + 1 }
          : previous)
      }

      function openPreviewSelection() {
        if (selectionState.selected.size === 0) return
        retrySelection()
        updateSelection(previous => previous.active && previous.selected.size > 0
          ? { ...previous, dialog: { kind: 'preview', ids: [...previous.selected] } }
          : previous)
      }

      function openArchiveSelection() {
        updateSelection(previous => previous.active && previous.selected.size > 0
          ? { ...previous, dialog: { kind: 'archive', ids: [...previous.selected] } }
          : previous)
      }

      function closeSelectionDialog() {
        updateSelection(previous => previous.dialog === null ? previous : { ...previous, dialog: null })
      }

      async function deleteSessionDirect(sessionId) {
        const currentRootId = selectionState.currentRootId
        if (currentRootId === undefined || sessionId === currentRootId) {
          throw new Error(t('menuDeleteUnavailable'))
        }
        const payload = await api('delete', {
          sessionIds: [sessionId],
          deleteDeliverables: true,
          currentSessionId: currentRootId,
        })
        if (payload.ok === true && payload.data?.complete === true) {
          window.setTimeout(() => window.location.reload(), 300)
          return
        }
        throw new Error(payload.error?.message || t('menuDeleteFailed'))
      }

      function BatchFooter() {
        const snapshot = useSelection()
        useLocaleSnapshot()
        const selectedCount = snapshot.selected.size
        const selectedRows = [...snapshot.selected]
          .map(id => snapshot.rowsById.get(id))
          .filter(row => row !== undefined)
        const canArchive = snapshot.loaded && selectedRows.length > 0
          && selectedRows.every(row => row.archivable === true)
        const canDelete = snapshot.loaded && selectedRows.length > 0
          && selectedRows.every(row => row.deletable === true)
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'wsm-batch-footer', role: 'region', 'aria-label': t('batchFooterLabel') },
            h('span', { className: 'wsm-batch-count', 'aria-live': 'polite' }, t('batchSelected', { count: selectedCount })),
            h('div', { className: 'wsm-batch-actions' },
              h('button', {
                type: 'button',
                className: 'wsm-btn wsm-btn-outline',
                disabled: !canArchive,
                title: selectedCount > 0 && !canArchive ? t('batchArchiveUnavailable') : undefined,
                onClick: openArchiveSelection,
              }, t('batchArchive')),
              h('button', {
                type: 'button',
                className: 'wsm-btn wsm-btn-danger-solid',
                disabled: !canDelete,
                title: selectedCount > 0 && !canDelete ? t('batchDeleteUnavailable') : undefined,
                onClick: openPreviewSelection,
              }, t('batchDelete')))))
      }

      function BatchList() {
        const snapshot = useSelection()
        useLocaleSnapshot()
        const dragRef = React.useRef(null)
        const suppressClickRef = React.useRef(false)
        const releaseTimer = React.useRef(null)
        const flatIds = snapshot.groups
          .flatMap(group => group.sessionIds)
          .filter(id => snapshot.rowsById.has(id))
        const indexById = new Map(flatIds.map((id, index) => [id, index]))
        const canSelect = id => {
          const row = snapshot.rowsById.get(id)
          return row !== undefined && (row.deletable === true || row.archivable === true)
            && row.archived !== true && row.blank !== true
        }
        const selectRange = (start, end) => {
          const from = Math.min(start, end)
          const to = Math.max(start, end)
          updateSelection(previous => {
            if (!previous.active) return previous
            const selected = new Set(previous.selected)
            for (let index = from; index <= to; index++) {
              const id = flatIds[index]
              const row = previous.rowsById.get(id)
              if (row !== undefined && (row.deletable === true || row.archivable === true)
                && row.archived !== true && row.blank !== true) {
                selected.add(id)
              }
            }
            return { ...previous, selected }
          })
        }

        React.useEffect(() => {
          const finishDrag = () => {
            const drag = dragRef.current
            if (drag === null) return
            dragRef.current = null
            if (!drag.moved) return
            suppressClickRef.current = true
            if (releaseTimer.current !== null) window.clearTimeout(releaseTimer.current)
            releaseTimer.current = window.setTimeout(() => {
              suppressClickRef.current = false
              releaseTimer.current = null
            }, 80)
          }
          window.addEventListener('pointerup', finishDrag)
          window.addEventListener('pointercancel', finishDrag)
          return () => {
            window.removeEventListener('pointerup', finishDrag)
            window.removeEventListener('pointercancel', finishDrag)
            if (releaseTimer.current !== null) window.clearTimeout(releaseTimer.current)
          }
        }, [])

        const rows = []
        for (const group of snapshot.groups) {
          const groupRows = []
          for (const id of group.sessionIds) {
            const row = snapshot.rowsById.get(id)
            if (row === undefined) continue
            const available = canSelect(id)
            const checked = snapshot.selected.has(id)
            const index = indexById.get(id)
            const title = row.title || t('unnamed')
            const blocked = available ? null : selectionStatus(t, row).label
            const note = available
              ? (row.deletable !== true && row.blockedReason === 'current' ? t('batchCurrentArchiveOnly') : null)
              : blocked
            groupRows.push(h('div', {
              key: id,
              role: 'checkbox',
              className: `wsm-batch-row${checked ? ' wsm-batch-row-selected' : ''}${available ? '' : ' wsm-batch-row-unavailable'}`,
              'aria-checked': checked,
              'aria-disabled': available ? undefined : 'true',
              'aria-label': available
                ? t(checked ? 'rowDeselect' : 'rowSelect', { title })
                : t('rowSelectBlocked', { title, reason: blocked || t('statusBlocked') }),
              tabIndex: 0,
              title: available ? title : `${title} · ${blocked || ''}`,
              onPointerDown: event => {
                if (!available || event.button !== 0) return
                dragRef.current = { start: index, moved: false }
              },
              onPointerEnter: () => {
                const drag = dragRef.current
                if (drag === null || !available || index === drag.start) return
                drag.moved = true
                selectRange(drag.start, index)
              },
              onClick: () => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false
                  return
                }
                if (available) toggleSelection(id)
              },
              onKeyDown: event => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                if (available) toggleSelection(id)
              },
            },
            h('span', { className: 'wsm-batch-checkbox', 'aria-hidden': true },
              h(IconSelect, { checked, blocked: !available, size: 16 })),
            h('span', { className: 'wsm-batch-name' }, title),
            note === null ? null : h('span', {
              className: available ? 'wsm-batch-note' : 'wsm-batch-blocked',
            }, note)))
          }
          if (groupRows.length === 0) continue
          rows.push(h('section', { key: group.key, className: 'wsm-batch-group' },
            h('div', { className: 'wsm-batch-group-title', title: group.title }, group.title),
            ...groupRows))
        }

        return h('div', {
          className: 'wsm-batch',
          'data-workspace-session-manager': 'batch',
          onContextMenu: event => {
            event.preventDefault()
            event.stopPropagation()
          },
        },
        h('style', null, CSS),
        h('div', { className: 'wsm-batch-head' },
          h('div', { className: 'wsm-batch-heading' },
            h('div', { className: 'wsm-batch-title' }, t('batchHeading')),
            h('div', { className: 'wsm-batch-hint' }, t('batchHint'))),
          h('button', {
            type: 'button',
            className: 'wsm-batch-exit',
            'aria-label': t('batchExit'),
            title: t('batchExit'),
            onClick: () => { exitSelection() },
          }, h(IconClose))),
        snapshot.error !== null
          ? h('div', { className: 'wsm-batch-alert', role: 'alert' },
              h('span', null, t('modeStale', { message: snapshot.error })),
              h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', onClick: retrySelection }, t('modeRetry')))
          : null,
        h('div', { className: 'wsm-batch-scroll', role: 'group', 'aria-label': t('batchHeading') },
          !snapshot.loaded && snapshot.loading
            ? h('div', { className: 'wsm-batch-state', role: 'status' },
                h('span', { className: 'wsm-spinner', 'aria-hidden': true }),
                h('span', null, t('loading')))
            : !snapshot.loaded && snapshot.error !== null
              ? h('div', { className: 'wsm-batch-state', role: 'alert' },
                  h('span', { className: 'wsm-batch-state-title' }, t('loadFailed')),
                  h('span', null, snapshot.error),
                  h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', onClick: retrySelection }, t('modeRetry')))
              : rows.length === 0
                ? h('div', { className: 'wsm-batch-state' },
                    h('span', { className: 'wsm-batch-state-title' }, t('batchEmpty')),
                    h('span', null, t('batchEmptyHint')))
                : rows))
      }

      function ArchiveDialog({ selectedIds, currentRootId, onRequestClose }) {
        useLocaleSnapshot()
        const [busy, setBusy] = React.useState(false)
        const [error, setError] = React.useState(null)
        const [failures, setFailures] = React.useState([])
        const [complete, setComplete] = React.useState(false)
        const dialogRef = React.useRef(null)

        React.useEffect(() => {
          if (dialogRef.current !== null) dialogRef.current.focus()
        }, [])

        React.useEffect(() => {
          const onKeyDown = event => {
            if (event.key !== 'Escape' || busy) return
            event.preventDefault()
            event.stopPropagation()
            onRequestClose()
          }
          document.addEventListener('keydown', onKeyDown, true)
          return () => document.removeEventListener('keydown', onKeyDown, true)
        }, [busy, onRequestClose])

        React.useEffect(() => {
          if (!complete) return undefined
          const timer = window.setTimeout(() => window.location.reload(), 900)
          return () => window.clearTimeout(timer)
        }, [complete])

        const confirm = () => {
          if (busy || complete) return
          setBusy(true)
          setError(null)
          setFailures([])
          api('archive', { sessionIds: selectedIds, currentSessionId: currentRootId }).then(payload => {
            if (payload.ok && payload.data) {
              setComplete(true)
              return
            }
            if (Array.isArray(payload.data?.results)) {
              setFailures(payload.data.results.filter(item => !item.ok))
            }
            setError(payload.error?.message || t('batchArchiveFailed'))
          }).catch(reason => {
            setError(reason?.message || t('networkError'))
          }).finally(() => { setBusy(false) })
        }

        const title = t('batchArchiveTitle')
        const count = selectedIds.length
        return h('div', { className: 'wsm-root', role: 'presentation' },
          h('div', {
            className: 'wsm-mask',
            'aria-hidden': true,
            onClick: () => { if (!busy && !complete) onRequestClose() },
          }),
          h('div', {
            ref: dialogRef,
            className: 'wsm-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'wsm-archive-title',
            tabIndex: -1,
            style: { width: 'min(540px, 100%)', minHeight: '0' },
          },
          h('div', { className: 'wsm-header' },
            h('div', { className: 'wsm-heading' },
              h('div', { className: 'wsm-title-row' },
                h('span', { className: 'wsm-title-icon' }, h(IconChecklist)),
                h('h2', { id: 'wsm-archive-title', className: 'wsm-title' }, title))),
            h('button', {
              type: 'button',
              className: 'wsm-icon-btn',
              'aria-label': t('close'),
              disabled: busy || complete,
              onClick: onRequestClose,
            }, h(IconClose))),
          h('div', { className: 'wsm-body' },
            complete
              ? h('div', { className: 'wsm-callout wsm-callout-success', role: 'status' },
                  h('span', { className: 'wsm-callout-icon' }, h(IconSuccess, { size: 18 })),
                  h('div', { className: 'wsm-callout-body' }, t('batchArchiveSuccess', { count })))
              : h(React.Fragment, null,
                  h('div', { className: 'wsm-callout' },
                    h('span', { className: 'wsm-callout-icon' }, h(IconChecklist)),
                    h('div', { className: 'wsm-callout-body' }, t('batchArchiveDesc', { count }))),
                  error !== null
                    ? h('div', { className: 'wsm-callout wsm-callout-warn', role: 'alert' },
                        h('span', { className: 'wsm-callout-icon' }, h(IconWarning)),
                        h('div', null,
                          h('div', { className: 'wsm-callout-title' }, t('batchArchiveFailed')),
                          h('div', { className: 'wsm-callout-body' }, error),
                          failures.length > 0
                            ? h('ul', { className: 'wsm-report-list' }, failures.map((item, index) => h('li', { key: item.sessionId || index },
                                h('strong', null, item.title || item.sessionId),
                                h('span', { className: 'wsm-report-warning' }, item.error || t('unknownError')))))
                            : null))
                    : null)),
          h('div', { className: 'wsm-footer' },
            h('span', { className: 'wsm-footer-status' }),
            h('div', { className: 'wsm-actions' },
              complete
                ? null
                : h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', disabled: busy, onClick: onRequestClose }, t('cancel')),
              complete
                ? null
                : h('button', { type: 'button', className: 'wsm-btn wsm-btn-primary', disabled: busy, onClick: confirm },
                    busy ? t('batchArchivePending') : t('batchArchiveConfirm', { count }))))))
      }

      function ConfirmDialog({ selectedIds, currentRootId, onRequestClose }) {
        const localeSnapshot = useLocaleSnapshot()
        const activeLocale = localeSnapshot.active
        const [stage, setStage] = React.useState('preview')
        const [plan, setPlan] = React.useState(null)
        const [previewError, setPreviewError] = React.useState(null)
        const [deleteDeliverables, setDeleteDeliverables] = React.useState(true)
        const [busy, setBusy] = React.useState(true)
        const [result, setResult] = React.useState(null)
        const dialogRef = React.useRef(null)
        const priorFocus = React.useRef(null)
        const previewAbort = React.useRef(null)
        const alive = React.useRef(true)

        React.useEffect(() => {
          alive.current = true
          const controller = new AbortController()
          previewAbort.current = controller
          api('preview', { sessionIds: selectedIds, currentSessionId: currentRootId }, controller.signal).then(payload => {
            if (!alive.current || controller.signal.aborted) return
            if (payload.ok) {
              setPlan(payload.data)
              setDeleteDeliverables((payload.data.artifacts?.deliverables?.ready ?? 0) > 0)
            } else {
              setPreviewError(payload.error?.message || t('previewFailed'))
            }
          }).catch(error => {
            if (error?.name === 'AbortError' || !alive.current || controller.signal.aborted) return
            setPreviewError(error?.message || t('networkError'))
          }).finally(() => {
            if (alive.current && !controller.signal.aborted) setBusy(false)
          })
          return () => {
            alive.current = false
            controller.abort()
          }
        }, [])

        const hasAnySuccess = result?.results?.some(item => item.ok) === true || result?.complete === true
        const closeOrReload = React.useCallback(() => {
          if (busy) return
          if (hasAnySuccess) window.location.reload()
          else onRequestClose()
        }, [busy, hasAnySuccess, onRequestClose])

        const cancelPreviewLoading = React.useCallback(() => {
          if (previewAbort.current) {
            previewAbort.current.abort()
            previewAbort.current = null
          }
          setBusy(false)
          onRequestClose()
        }, [onRequestClose])

        const requestClose = React.useCallback(() => {
          if (stage === 'deleting') return
          if (stage === 'preview' && busy) {
            cancelPreviewLoading()
            return
          }
          if (busy) return
          if (stage === 'result') {
            closeOrReload()
            return
          }
          onRequestClose()
        }, [busy, cancelPreviewLoading, closeOrReload, onRequestClose, stage])

        React.useEffect(() => {
          priorFocus.current = document.activeElement
          const previousOverflow = document.body.style.overflow
          document.body.style.overflow = 'hidden'
          if (dialogRef.current !== null) dialogRef.current.focus()
          return () => {
            document.body.style.overflow = previousOverflow
            const previous = priorFocus.current
            if (previous && typeof previous.focus === 'function') {
              try { previous.focus() } catch {}
            }
          }
        }, [])

        React.useEffect(() => {
          if (dialogRef.current !== null) dialogRef.current.focus()
        }, [stage])

        React.useEffect(() => {
          const onKeyDown = event => {
            if (event.key === 'Escape') {
              if (busy && stage === 'deleting') return
              event.preventDefault()
              event.stopPropagation()
              requestClose()
              return
            }
            if (event.key !== 'Tab') return
            const node = dialogRef.current
            if (node === null) return
            const focusable = [...node.querySelectorAll(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
            )].filter(element => element.getClientRects().length > 0)
            if (focusable.length === 0) {
              event.preventDefault()
              node.focus()
              return
            }
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          }
          document.addEventListener('keydown', onKeyDown, true)
          return () => document.removeEventListener('keydown', onKeyDown, true)
        }, [busy, requestClose, stage])

        React.useEffect(() => {
          if (stage !== 'result' || result?.complete !== true) return undefined
          const timer = window.setTimeout(() => window.location.reload(), 1250)
          return () => window.clearTimeout(timer)
        }, [stage, result])

        const confirmDelete = () => {
          if (busy || plan === null || plan.blockers.length > 0 || selectedIds.length === 0) return
          setStage('deleting')
          setBusy(true)
          setPreviewError(null)
          const deliverables = deleteDeliverables && (plan.artifacts?.deliverables?.ready ?? 0) > 0
          api('delete', {
            sessionIds: selectedIds,
            deleteDeliverables: deliverables,
            currentSessionId: currentRootId,
          }).then(payload => {
            if (!alive.current) return
            if (payload.data) {
              setResult(payload.data)
              setStage('result')
            } else {
              if (Array.isArray(payload.error?.blockers)) {
                setPlan(previous => previous === null ? previous : { ...previous, blockers: payload.error.blockers })
              }
              setPreviewError(payload.error?.message || t('requestFailed'))
              setStage('preview')
            }
          }).catch(error => {
            if (!alive.current) return
            setPreviewError(error?.message || t('networkError'))
            setStage('preview')
          }).finally(() => {
            if (alive.current) setBusy(false)
          })
        }

        const titleBySession = new Map((plan?.sessions ?? []).map(row => [row.sessionId, row.title || t('unnamed')]))
        const sessionLabel = sessionId => titleBySession.get(sessionId) || sessionId
        const header = h('div', { className: 'wsm-header' },
          h('div', { className: 'wsm-heading' },
            h('div', { className: 'wsm-title-row' },
              h('span', { className: 'wsm-title-icon' }, h(IconChecklist)),
              h('h2', { id: 'wsm-title', className: 'wsm-title' }, t('title'))),
            h('p', { className: 'wsm-subtitle' }, t('confirmSubtitle'))),
          h('button', {
            type: 'button',
            className: 'wsm-icon-btn',
            'aria-label': t('close'),
            disabled: stage === 'deleting',
            onClick: requestClose,
          }, h(IconClose)))

        let content = null
        let footer = null

        if (stage === 'preview') {
          if (busy && plan === null && previewError === null) {
            content = h('div', { className: 'wsm-loading', role: 'status' },
              h('span', { className: 'wsm-spinner', 'aria-hidden': true }),
              h('span', null, t('previewing')))
            footer = h('div', { className: 'wsm-footer' },
              h('span', { className: 'wsm-footer-status' }),
              h('div', { className: 'wsm-actions' },
                h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', onClick: requestClose }, t('back'))))
          } else if (previewError !== null && plan === null) {
            content = h('div', { className: 'wsm-error', role: 'alert' },
              h('span', { className: 'wsm-error-detail' }, `${t('previewFailed')} ${previewError}`))
            footer = h('div', { className: 'wsm-footer' },
              h('span', { className: 'wsm-footer-status' }),
              h('div', { className: 'wsm-actions' },
                h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', disabled: busy, onClick: requestClose }, t('back'))))
          } else if (plan !== null) {
            if (plan.blockers.length > 0) {
              content = h(React.Fragment, null,
                h('div', { className: 'wsm-callout wsm-callout-warn', role: 'alert' },
                  h('span', { className: 'wsm-callout-icon' }, h(IconWarning)),
                  h('div', null,
                    h('div', { className: 'wsm-callout-title' }, t('blockersTitle')),
                    h('div', { className: 'wsm-callout-body' }, t('blockersHint')))),
                h('ul', { className: 'wsm-blocker-list' }, plan.blockers.map((blocker, index) => h('li', { key: `${blocker.sessionId}-${index}` },
                  h('span', { className: 'wsm-blocker-title' }, blocker.title || sessionLabel(blocker.sessionId)),
                  h('span', { className: 'wsm-blocker-reason' }, [reasonText(t, blocker.reason), blocker.message || ''].filter(Boolean).join(' '))))),
                previewError !== null ? h('div', { className: 'wsm-callout wsm-callout-warn', role: 'alert' }, h('div', { className: 'wsm-callout-body' }, previewError)) : null)
              footer = h('div', { className: 'wsm-footer' },
                h('span', { className: 'wsm-footer-status' }),
                h('div', { className: 'wsm-actions' },
                  h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', disabled: busy, onClick: requestClose }, t('back'))))
            } else {
              const artifacts = plan.artifacts
              const logs = artifacts.logs
              const attachments = artifacts.attachments
              const spill = artifacts.spill
              const deliverables = artifacts.deliverables
              const targetCount = plan.rootCount + plan.relatedCount
              const canDeleteDeliverables = deliverables.ready > 0
              const willDeleteDeliverables = deleteDeliverables && canDeleteDeliverables
              const notes = []
              if (attachments.shared > 0) notes.push(t('itemSharedAttachments', { count: attachments.shared }))
              if (attachments.unavailable + attachments.unsafe > 0) {
                notes.push(t('itemAttachmentsUnavailable', { count: attachments.unavailable + attachments.unsafe }))
              }
              if (artifacts.unverifiedOtherLogs) notes.push(t('itemUnverified'))

              const summaryGrid = h('div', { className: 'wsm-summary-grid' },
                h('div', { className: 'wsm-summary-card' },
                  h('span', { className: 'wsm-summary-label' }, t('summarySessions')),
                  h('span', { className: 'wsm-summary-value' }, `${targetCount}`),
                  h('span', { className: 'wsm-summary-detail' }, t('summarySessionsDetail', { roots: plan.rootCount, related: plan.relatedCount }))),
                h('div', { className: 'wsm-summary-card' },
                  h('span', { className: 'wsm-summary-label' }, t('summaryLogs')),
                  h('span', { className: 'wsm-summary-value' }, `${logs.files}`),
                  h('span', { className: 'wsm-summary-detail' }, t('summaryLogsDetail', { files: logs.files, size: formatBytes(logs.bytes) }))),
                h('div', { className: 'wsm-summary-card' },
                  h('span', { className: 'wsm-summary-label' }, t('summaryAttachments')),
                  h('span', { className: 'wsm-summary-value' }, `${attachments.ready + spill.files}`),
                  h('span', { className: 'wsm-summary-detail' }, t('summaryAttachmentsDetail', { attachments: attachments.ready, spill: spill.files }))),
                h('div', { className: 'wsm-summary-card' },
                  h('span', { className: 'wsm-summary-label' }, t('summaryDeliverables')),
                  h('span', { className: 'wsm-summary-value' }, willDeleteDeliverables ? `${deliverables.ready}` : '0'),
                  h('span', { className: 'wsm-summary-detail' }, t('summaryDeliverablesDetail', {
                    count: willDeleteDeliverables ? deliverables.ready : 0,
                    size: formatBytes(willDeleteDeliverables ? deliverables.bytes : 0),
                  }))))

              const items = []
              items.push(h('li', { key: 'records' },
                h('span', { className: 'wsm-dot', 'aria-hidden': true }),
                h('span', null,
                  h('span', null, t('itemSessionRecords', { count: targetCount })),
                  h('span', { className: 'wsm-sub' }, t('itemSessionLogs', { files: logs.files, size: formatBytes(logs.bytes) })))))
              if (plan.relatedCount > 0) {
                items.push(h('li', { key: 'related' },
                  h('span', { className: 'wsm-dot', 'aria-hidden': true }),
                  h('span', null, t('itemRelatedSessions', { count: plan.relatedCount }))))
              }
              if (attachments.ready > 0) {
                items.push(h('li', { key: 'attachments' },
                  h('span', { className: 'wsm-dot', 'aria-hidden': true }),
                  h('span', null, t('itemAttachments', { count: attachments.ready, size: formatBytes(attachments.bytes) }))))
              }
              if (spill.files > 0) {
                items.push(h('li', { key: 'spill' },
                  h('span', { className: 'wsm-dot', 'aria-hidden': true }),
                  h('span', null, t('itemSpill', { count: spill.files, size: formatBytes(spill.bytes) }))))
              }

              const deliverableNotes = []
              if (deliverables.shared > 0) deliverableNotes.push(t('keepSharedDeliverables', { count: deliverables.shared }))
              if (deliverables.outsideWorkspace > 0) deliverableNotes.push(t('keepOutsideDeliverables', { count: deliverables.outsideWorkspace }))
              if (deliverables.unsafe + deliverables.missing > 0) {
                deliverableNotes.push(t('keepUnsafeDeliverables', { count: deliverables.unsafe + deliverables.missing }))
              }

              const deliverableBox = h('div', { className: 'wsm-deliverable-box' },
                canDeleteDeliverables
                  ? h('label', { className: 'wsm-check' },
                      h(Checkbox, {
                        checked: deleteDeliverables,
                        label: t('deliverableOption', { count: deliverables.ready }),
                        disabled: busy,
                        onChange: setDeleteDeliverables,
                      }),
                      h('span', null, t('deliverableOption', { count: deliverables.ready })))
                  : h('div', { className: 'wsm-note' }, t('noDeliverables')),
                canDeleteDeliverables ? h('p', { className: 'wsm-note' }, t('deliverableHint')) : null,
                canDeleteDeliverables && deleteDeliverables
                  ? h('ul', { className: 'wsm-file-list', 'aria-label': t('deliverableHeading') }, deliverables.items.map(item => h('li', { key: item.path },
                      h('span', { className: 'wsm-file-path' }, item.path),
                      h('span', { className: 'wsm-file-size' }, formatBytes(item.bytes)))))
                  : null,
                canDeleteDeliverables && deleteDeliverables
                  ? h('div', { className: 'wsm-note' }, t('deliverablesReadyLabel', { count: deliverables.ready, size: formatBytes(deliverables.bytes) }))
                  : null,
                ...deliverableNotes.map((note, index) => h('p', { key: `deliverable-note-${index}`, className: 'wsm-note' }, note)))

              content = h(React.Fragment, null,
                h('div', { className: 'wsm-callout wsm-callout-danger', role: 'alert' },
                  h('span', { className: 'wsm-callout-icon' }, h(IconWarning)),
                  h('div', null,
                    h('div', { className: 'wsm-callout-title' }, t('warningTitle')),
                    h('div', { className: 'wsm-callout-body' }, t('warningBody')))),
                summaryGrid,
                h('section', { className: 'wsm-section' },
                  h('h3', { className: 'wsm-section-title' }, t('willRemove')),
                  h('ul', { className: 'wsm-list' }, ...items),
                  ...notes.map((note, index) => h('p', { key: `note-${index}`, className: 'wsm-note' }, note))),
                h('section', { className: 'wsm-section' },
                  h('h3', { className: 'wsm-section-title' }, t('deliverableHeading')),
                  deliverableBox),
                previewError !== null
                  ? h('div', { className: 'wsm-callout wsm-callout-warn', role: 'alert' }, h('div', { className: 'wsm-callout-body' }, previewError))
                  : null)
              footer = h('div', { className: 'wsm-footer' },
                h('span', { className: 'wsm-footer-status' }, t('modeSelectedCount', { count: plan.rootCount })),
                h('div', { className: 'wsm-actions' },
                  h('button', { type: 'button', className: 'wsm-btn wsm-btn-outline', disabled: busy, onClick: requestClose }, t('back')),
                  h('button', {
                    type: 'button',
                    className: 'wsm-btn wsm-btn-danger-solid',
                    disabled: busy || plan.blockers.length > 0,
                    onClick: confirmDelete,
                  }, t('confirmDeleteCount', { count: plan.rootCount }))))
            }
          }
        } else if (stage === 'deleting') {
          content = h('div', { className: 'wsm-progress', role: 'status', 'aria-live': 'polite' },
            h('div', { className: 'wsm-progress-title' },
              h('span', { className: 'wsm-spinner', 'aria-hidden': true }),
              h('span', null, t('deleting'))),
            h('p', { className: 'wsm-progress-note' }, t('deletingHint')),
            h('div', { className: 'wsm-progressbar', role: 'progressbar', 'aria-label': t('deleting') },
              h('span', { 'aria-hidden': true })))
        } else if (stage === 'result' && result !== null) {
          const complete = result.complete === true
          const succeeded = result.results.filter(item => item.ok).length
          const failed = result.results.filter(item => !item.ok)
          const warnings = result.warnings || []
          const removed = result.removed || {}
          content = h('div', { className: 'wsm-result', role: 'status', 'aria-live': 'polite' },
            h('span', { className: `wsm-result-icon ${complete ? 'wsm-result-icon-success' : 'wsm-result-icon-warn'}` },
              complete ? h(IconSuccess) : h(IconWarning)),
            h('h3', { className: 'wsm-result-title' }, complete ? t('successTitle') : t('partialTitle')),
            h('p', { className: 'wsm-result-body' }, complete
              ? t('successBody', { count: succeeded })
              : t('partialBody')),
            Number.isFinite(removed.sessionDirectories)
              ? h('p', { className: 'wsm-result-body' }, t('removedSummary', {
                  logs: removed.sessionDirectories || 0,
                  attachments: removed.attachments || 0,
                  spill: removed.spillFiles || 0,
                  deliverables: removed.deliverables || 0,
                }))
              : null,
            failed.length > 0
              ? h('ul', { className: 'wsm-report-list', 'aria-label': t('failedTitle') }, failed.map(item => h('li', { key: item.sessionId },
                  h('strong', { title: item.sessionId }, sessionLabel(item.sessionId)),
                  h('span', { className: 'wsm-report-error' }, t('failedSessionDetails', { message: item.error || t('unknownError') })))))
              : null,
            warnings.length > 0
              ? h('ul', { className: 'wsm-report-list', 'aria-label': t('warningsTitle') }, warnings.map((warning, index) => h('li', { key: `${warning.code}-${index}` },
                  h('strong', null, `${warningText(t, warning.code)}${warning.sessionId ? ` · ${sessionLabel(warning.sessionId)}` : ''}`),
                  h('span', { className: 'wsm-report-warning' }, `${warning.path ? `${warning.path} · ` : ''}${warning.message || ''}`))))
              : null,
            complete
              ? h('span', { className: 'wsm-refreshing' }, t('refreshing'))
              : null)
          footer = h('div', { className: 'wsm-footer' },
            h('span', { className: 'wsm-footer-status' }),
            h('div', { className: 'wsm-actions' },
              h('button', {
                type: 'button',
                className: `wsm-btn ${complete ? 'wsm-btn-primary' : 'wsm-btn-outline'}`,
                onClick: hasAnySuccess ? () => window.location.reload() : closeOrReload,
              }, hasAnySuccess ? t('refreshNow') : t('closeResult'))))
        }

        return h('div', { className: 'wsm-root', role: 'presentation' },
          h('div', {
            className: 'wsm-mask',
            'aria-hidden': true,
            onClick: () => { if (stage !== 'deleting') requestClose() },
          }),
          h('div', {
            ref: dialogRef,
            className: 'wsm-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'wsm-title',
            'aria-busy': busy ? 'true' : undefined,
            tabIndex: -1,
            'data-wsm-stage': stage,
          }, header, h('div', { className: 'wsm-body' }, content), footer))
      }

      function currentRootIdOf(state) {
        let row = Object.values(state.byId ?? {}).find(item => (item.retainedBy?.mainView ?? 0) > 0)
        const seen = new Set()
        while (row !== undefined && (row.origin === 'subagent' || row.origin === 'side')
          && row.parentId !== undefined && !seen.has(row.id)) {
          seen.add(row.id)
          const parent = state.byId[row.parentId]
          if (parent === undefined) break
          row = parent
        }
        return row?.id
      }

      function Overlay({ useSessions }) {
        const snapshot = useSelection()
        useLocaleSnapshot()
        const currentRootId = typeof useSessions === 'function'
          ? useSessions(currentRootIdOf)
          : undefined

        React.useEffect(() => {
          publishCurrentRootId(currentRootId)
        }, [currentRootId])

        React.useEffect(() => {
          if (!snapshot.active) return undefined
          let disposed = false
          let inFlight = null
          const load = async showInitial => {
            if (disposed || inFlight !== null) return
            const controller = new AbortController()
            inFlight = controller
            if (showInitial && !selectionState.loaded) setSelectionLoading()
            try {
              const payload = await api('list', { currentSessionId: currentRootId }, controller.signal)
              if (disposed || controller.signal.aborted) return
              if (payload.ok && payload.data) applySelectionOverview(payload.data)
              else setSelectionError(payload.error?.message || t('loadFailed'))
            } catch (error) {
              if (error?.name === 'AbortError' || disposed) return
              setSelectionError(error?.message || t('networkError'))
            } finally {
              if (inFlight === controller) inFlight = null
            }
          }
          load(true)
          const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') load(false)
          }, 3000)
          const onFocus = () => { load(false) }
          const onVisible = () => { if (document.visibilityState === 'visible') load(false) }
          window.addEventListener('focus', onFocus)
          document.addEventListener('visibilitychange', onVisible)
          return () => {
            disposed = true
            window.clearInterval(timer)
            window.removeEventListener('focus', onFocus)
            document.removeEventListener('visibilitychange', onVisible)
            if (inFlight !== null) inFlight.abort()
          }
        }, [snapshot.active, snapshot.refreshToken, currentRootId])

        React.useEffect(() => {
          if (!snapshot.active || snapshot.dialog !== null) return undefined
          const onKeyDown = event => {
            if (event.key !== 'Escape' || event.defaultPrevented) return
            const target = event.target
            if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null) return
            event.preventDefault()
            exitSelection()
          }
          document.addEventListener('keydown', onKeyDown)
          return () => document.removeEventListener('keydown', onKeyDown)
        }, [snapshot.active, snapshot.dialog])

        if (!snapshot.active && snapshot.dialog === null) return null
        return h(React.Fragment, null,
          h('style', null, CSS),
          snapshot.dialog?.kind === 'preview'
            ? h(ConfirmDialog, {
                selectedIds: snapshot.dialog.ids,
                currentRootId,
                onRequestClose: closeSelectionDialog,
              })
            : null,
          snapshot.dialog?.kind === 'archive'
            ? h(ArchiveDialog, {
                selectedIds: snapshot.dialog.ids,
                currentRootId,
                onRequestClose: closeSelectionDialog,
              })
            : null)
      }

      const selectionObservable = {
        getSnapshot: () => selectionState,
        subscribe: listener => {
          selectionListeners.add(listener)
          return () => selectionListeners.delete(listener)
        },
      }
      const isArchived = sessionId => {
        const ids = ctx.workspaces.list.getSnapshot().archivedSessionIds
        return Array.isArray(ids) && ids.includes(sessionId)
      }

      ctx.effect(() => ctx.contextMenus.register({
        id: 'workspace-session-manager.manage',
        target: 'session',
        order: 700,
        observe: () => [ctx.locale, ctx.workspaces.list, selectionObservable],
        resolve: target => {
          if (selectionState.active) return []
          const actions = []
          if (!isArchived(target.sessionId)) {
            actions.push({
              id: 'manage',
              label: t('menuManage'),
              icon: { key: 'workspaceSessionManager.manage' },
              afterContent: true,
              run: () => { enterSelection() },
            })
          }
          actions.push({
            id: 'delete',
            label: t('menuDelete'),
            icon: { key: 'workspaceSessionManager.delete' },
            danger: true,
            afterContent: true,
            disabled: selectionState.currentRootId === undefined || target.sessionId === selectionState.currentRootId,
            failureLabel: t('menuDeleteFailed'),
            run: () => deleteSessionDirect(target.sessionId),
          })
          return actions
        },
      }), 'workspace-session-manager: session menu')

      ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
        name: 'contextMenu.icon',
        key: 'workspaceSessionManager.manage',
      }, IconManageMenu))

      ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
        name: 'contextMenu.icon',
        key: 'workspaceSessionManager.delete',
      }, IconDeleteMenu))

      ctx.effect(() => () => { unmountBatchSlot() }, 'workspace-session-manager: batch view cleanup')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'workspace-session-manager.dialog',
        order: 900,
        label: () => t('title'),
      }, Overlay))
    }

    return {
      inject: ['slots', 'locale', 'contextMenus', 'workspaces'],
      apply,
    }
  },
})
