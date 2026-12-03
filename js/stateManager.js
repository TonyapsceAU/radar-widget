        // 控制項事件交由處理器修改狀態，再透過共用流程同步整個介面。
        const handlers = {
          onChangeProfile(index, profile) {
            const duplicate = state.activeProfiles.some((active, activeIndex) =>
              activeIndex !== index &&
              active.factionId === profile.factionId &&
              active.branchId === profile.branchId &&
              active.classId === profile.classId);
            if (duplicate) {
              const notice = document.getElementById('profileNotice');
              if (notice) notice.textContent = '這組體系、分支與階位已在其他比較卡片中。';
              renderControls(data, state, handlers);
              return;
            }
            const notice = document.getElementById('profileNotice');
            if (notice) notice.textContent = '';
            state.activeProfiles[index] = profile;
            handleStateChange();
          },
          onAddProfile(profile) {
            if (state.activeProfiles.length >= data.systemConfig.limits.maxSelectedProfiles) return;
            state.activeProfiles.push({
              factionId: profile.factionId,
              branchId: profile.branchId,
              classId: profile.classId
            });
            handleStateChange();
          },
          onRemoveProfile(index) {
            state.activeProfiles.splice(index, 1);
            handleStateChange();
          },
          onToggleMetric(metricId) {
            const isEnabled = state.enabledMetrics.includes(metricId);
            state.enabledMetrics = isEnabled
              ? state.enabledMetrics.filter((id) => id !== metricId)
              : [...state.enabledMetrics, metricId];
            if (!state.enabledMetrics.includes(state.selectedMetricId)) {
              state.selectedMetricId = null;
            }
            handleStateChange();
          },
          onSelectMetric(metricId) {
            state.selectedMetricId = metricId;
            handleStateChange();
          },
          onToggleAllSubMetrics() {
            state.showAllSubMetrics = !state.showAllSubMetrics;
            state.selectedMetricId = null;
            handleStateChange();
          },
          onToggleEditor() {
            state.editorOpen = !state.editorOpen;
            handleStateChange();
          },
          onChangeEditorTab(tabId) {
            state.activeEditorTab = tabId;
            handleStateChange();
          },
          onSelectEditorProfile(profileKey) {
            state.editingProfileKey = profileKey;
            saveUserState(state);
            renderScoreEditor(data, state, handlers);
          },
          onChangeScore(profile, metricId, subMetricId, value) {
            const profileKey = getProfileKey(profile.factionId, profile.branchId, profile.classId);
            if (!state.scoreOverrides[profileKey]) state.scoreOverrides[profileKey] = {};
            if (!state.scoreOverrides[profileKey][metricId]) {
              state.scoreOverrides[profileKey][metricId] = { subMetrics: {} };
            }
            state.scoreOverrides[profileKey][metricId].subMetrics[subMetricId] = value;
            handleStateChange({ renderControls: false, renderEditor: false });
          },
          onResetScores(profileKey) {
            delete state.scoreOverrides[profileKey];
            handleStateChange();
          }
        };