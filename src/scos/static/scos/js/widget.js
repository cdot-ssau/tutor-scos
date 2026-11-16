(function () {
    const currentScript = document.currentScript;
    const cmsBaseUrl = currentScript?.dataset?.cmsBaseUrl || new URL(currentScript.src).origin;
    let activeObserver = null;
    let lastCheckedPath = '';

    async function checkCourseWidget() {
        if (!window.location.href.includes('course-v1:')) {
            return;
        }

        const getURL = new URL('/scos/course/check/', cmsBaseUrl);
        const courseURL = new URL(window.location.href);
        courseURL.search = '';
        courseURL.hash = '';
        getURL.searchParams.set('course_url', courseURL.toString());

        try {
            const getResponse = await fetch(getURL.toString(), {
                method: 'GET',
                mode: 'cors',
            });

            if (getResponse.redirected) {
                window.location.href = getResponse.url;
                return;
            }

            if (!getResponse.ok) {
                throw new Error(`Response status: ${getResponse.status}`);
            }

            const json = await getResponse.json();
            if (!json?.scos?.widget_url || !json?.scos?.course_id) {
                return;
            }

            if (json.scos.course_id === 'test-course-id') {
                renderWidget(null, true);
                return;
            }

            const src = new URL('/public/widgets/feedback-widget', json.scos.widget_url);
            src.searchParams.set('courseid', json.scos.course_id);
            src.searchParams.set('version', json.scos.course_version);

            renderWidget(src.toString(), false);
        } catch (error) {
            console.warn('[SCOS Widget] Load error:', error.message);
        }
    }

    function renderWidget(iframeSrc, isMock = false) {
        if (activeObserver) {
            activeObserver.disconnect();
            activeObserver = null;
        }

        const section = document.createElement('section');
        section.id = 'scos-feedback-section';
        section.classList.add('mt-4');

        const header = document.createElement('h3');
        header.classList.add('details-header')
        header.textContent = 'Отзывы слушателей';
        section.append(header);

        if (isMock) {
            const placeholder = document.createElement('div');
            placeholder.style.cssText =
                'width: 100%; height: 350px; border: 2px dashed #adb5bd; border-radius: 8px; ' +
                'background-color: #f8f9fa; display: flex; flex-direction: column; ' +
                'align-items: center; justify-content: center; color: #495057; text-align: center; padding: 16px;';
            placeholder.innerHTML =
                '<strong>Тестовая заглушка виджета отзывов ГИС СЦОС</strong>' +
                '<span style="font-size: 0.9em; margin-top: 8px;">Сервер СЦОС недоступен, отображается макет блока (350px)</span>';
            section.append(placeholder);
        } else {
            const iframe = document.createElement('iframe');
            iframe.setAttribute('src', iframeSrc);
            iframe.setAttribute('scrolling', 'no');
            iframe.setAttribute('width', '100%');
            iframe.setAttribute('height', '350');
            iframe.setAttribute('frameborder', '0');
            section.append(iframe);
        }

        const ensureMounted = () => {
            if (!window.location.href.includes('course-v1:')) {
                return;
            }
            const target = document.querySelector('.course-about-overview');
            if (target && !document.getElementById('scos-feedback-section')) {
                target.appendChild(section);
            }
        };

        ensureMounted();

        activeObserver = new MutationObserver(ensureMounted);
        activeObserver.observe(document.body, { childList: true, subtree: true });
    }

    function handleRouteChange() {
        const currentPath = window.location.pathname;
        if (currentPath === lastCheckedPath) {
            return;
        }
        lastCheckedPath = currentPath;
        if (activeObserver) {
            activeObserver.disconnect();
            activeObserver = null;
        }
        document.getElementById('scos-feedback-section')?.remove();
        checkCourseWidget();
    }

    const originalPushState = history.pushState;
    history.pushState = function (...args) {
        originalPushState.apply(this, args);
        handleRouteChange();
    };

    const originalReplaceState = history.replaceState;
    history.replaceState = function (...args) {
        originalReplaceState.apply(this, args);
        handleRouteChange();
    };

    window.addEventListener('popstate', handleRouteChange);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', handleRouteChange);
    } else {
        handleRouteChange();
    }
})();