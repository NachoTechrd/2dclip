        window.onload = function () {
            getOrCreateGuestId();
            mergeCustomAssetsIntoCatalog();
            try {
                const localSettings = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
                applyUserSettings(localSettings);
            } catch (e) {}
            setAIGeneratorEngine(aiGeneratorEngine || 'azure', true);
            loadElevenConfig();
            checkStudioAuth();

            populateStoryLibrary();
            const hasTpl = (k) => Boolean(k && (Object.hasOwn(TEMPLATES, k) || (typeof DIRECTOR_TEMPLATES !== 'undefined' && Object.hasOwn(DIRECTOR_TEMPLATES, k))));
            const getTpl = (k) => (typeof DIRECTOR_TEMPLATES !== 'undefined' && Object.hasOwn(DIRECTOR_TEMPLATES, k)) ? DIRECTOR_TEMPLATES[k] : TEMPLATES[k];
            const requested = new URLSearchParams(location.search).get('historia');
            if (hasTpl(requested)) {
                currentConfig = structuredClone(getTpl(requested));
            } else if (window.__NT_CUSTOM_CONFIG__) {
                currentConfig = window.__NT_CUSTOM_CONFIG__;
            } else {
                try {
                    const saved = localStorage.getItem(STORAGE_KEY);
                    if (saved) {
                        const parsed = JSON.parse(saved);
                        if (parsed && Array.isArray(parsed.scenes) && (!parsed._templateKey || hasTpl(parsed._templateKey))) currentConfig = parsed;
                    }
                } catch (e) {}
            }
            syncGlobalInputsFromConfig();
            if (typeof syncTemplateSelectorUI === 'function') {
                syncTemplateSelectorUI(currentConfig?._templateKey || 'pro_ejemplo_curiosidad');
            }
            if ((currentConfig.generatedByAI || hasTpl(currentConfig._templateKey)) && loopMode === 'single') toggleLoopMode();
            synchronizeAllSceneDurations();
            populateVoicesDropdown();
            setTimeout(populateVoicesDropdown, 300);
            setTimeout(populateVoicesDropdown, 1200);
            renderScene(0);
            renderActiveSceneEditor();
            sceneStartTime = performance.now();
            animFrameId = requestAnimationFrame(tickLoop);
            if (typeof refreshAllApiKeyBadges === 'function') refreshAllApiKeyBadges();
            initCloudSession();
        };

