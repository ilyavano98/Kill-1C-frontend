import React, { useState, useEffect, useCallback } from 'react';
import { Button, Spinner, Form, Modal, Badge, Card, Alert, Table } from 'react-bootstrap';
import {
    getMyBusinesses,
    getIndustryTemplates,
    getIndustryTemplateVersion,
    previewTemplateInstallation,
    installTemplate,
    getCustomerObjectTypes,
    createCustomerObjectType,
    addCustomerObjectTypeField,
} from '../api/api';
import { useNotification } from '../components/NotificationProvider';

// --- Секции definition_json (industry-templates-api.md §6) ---
const SECTION_LABELS = {
    customerObjectTypes: 'Типы объектов клиента',
    services: 'Услуги',
    resourcePresets: 'Виды ресурсов',
    processes: 'Процессы',
    roles: 'Роли',
    documents: 'Документы',
    dashboards: 'Дашборды',
    automations: 'Автоматизации',
    eventTypes: 'Типы событий',
};

// kind из preview-ответа → подпись
const KIND_LABELS = {
    ...SECTION_LABELS,
    features: 'Модули',
    terminology: 'Терминология',
};

// Каталог не отдаёт формат ссылки на последнюю версию — ищем defensively
// (при получении реального ответа уточнить у бэкендера)
const resolveVersionId = (t) => {
    if (!t) return null;
    for (const k of ['latestVersionId', 'currentVersionId', 'publishedVersionId', 'versionId', 'lastVersionId']) {
        if (t[k] !== null && t[k] !== undefined) return t[k];
    }
    const versions = Array.isArray(t.versions) ? t.versions : [];
    const published = versions.filter(v => String(v.status || '').toUpperCase() === 'PUBLISHED');
    const list = published.length ? published : versions;
    const last = list[list.length - 1];
    return last?.id ?? last?.versionId ?? null;
};

// Ответ axios или данные напрямую; список или { content: [...] }
const asArray = (response) => {
    const data = response?.data !== undefined ? response.data : response;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
};

const IndustryTemplates = () => {
    const { addNotification } = useNotification();

    // --- Бизнес (tenant) ---
    const [businesses, setBusinesses] = useState([]);
    const [businessId, setBusinessId] = useState('');
    const [loadingBusinesses, setLoadingBusinesses] = useState(true);
    const [businessesError, setBusinessesError] = useState(null);

    // --- Каталог ---
    const [templates, setTemplates] = useState([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);

    // --- Модалка установки ---
    const [selected, setSelected] = useState(null);   // шаблон
    const [showModal, setShowModal] = useState(false);
    const [versionId, setVersionId] = useState('');   // resolved или вручную
    const [definition, setDefinition] = useState(null);
    const [loadingDefinition, setLoadingDefinition] = useState(false);
    const [preview, setPreview] = useState(null);     // { actions, conflicts }
    const [previewing, setPreviewing] = useState(false);
    const [installing, setInstalling] = useState(false);
    const [installed, setInstalled] = useState(false);
    const [materializing, setMaterializing] = useState(false);
    const [materializeLog, setMaterializeLog] = useState(null); // строки журнала

    // --- Загрузка бизнесов пользователя ---
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const response = await getMyBusinesses();
                const list = asArray(response);
                if (cancelled) return;
                setBusinesses(list);
                if (list.length) setBusinessId(String(list[0].id));
            } catch (e) {
                console.error('LOAD BUSINESSES ERROR:', e);
                if (!cancelled) setBusinessesError(e?.response?.status || 'error');
            } finally {
                if (!cancelled) setLoadingBusinesses(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    // --- Загрузка каталога ---
    const loadTemplates = useCallback(async (bid) => {
        setLoadingTemplates(true);
        try {
            const response = await getIndustryTemplates(bid || undefined);
            setTemplates(asArray(response));
        } catch (e) {
            console.error('LOAD TEMPLATES ERROR:', e);
            addNotification('Не удалось загрузить каталог шаблонов', 'danger');
            setTemplates([]);
        } finally {
            setLoadingTemplates(false);
        }
    }, [addNotification]);

    useEffect(() => {
        if (loadingBusinesses) return;
        loadTemplates(businessId);
    }, [loadingBusinesses, businessId, loadTemplates]);

    // --- Открытие шаблона: определить версию и загрузить definition ---
    const openTemplate = (t) => {
        setSelected(t);
        setShowModal(true);
        setPreview(null);
        setInstalled(false);
        setMaterializeLog(null);
        setDefinition(null);
        const resolved = resolveVersionId(t);
        setVersionId(resolved !== null && resolved !== undefined ? String(resolved) : '');
        if (resolved !== null && resolved !== undefined) {
            loadDefinition(resolved);
        }
    };

    const loadDefinition = async (vid) => {
        setLoadingDefinition(true);
        setDefinition(null);
        try {
            const response = await getIndustryTemplateVersion(vid);
            const data = response?.data !== undefined ? response.data : response;
            // контракт: десериализованное поле definition; fallback — definition_json
            let def = data?.definition;
            if (!def && typeof data?.definition_json === 'string') {
                try { def = JSON.parse(data.definition_json); } catch { def = null; }
            }
            setDefinition(def || {});
        } catch (e) {
            console.error('LOAD VERSION ERROR:', e);
            addNotification('Не удалось загрузить версию шаблона', 'danger');
        } finally {
            setLoadingDefinition(false);
        }
    };

    const changeVersionId = (e) => {
        const vid = e.target.value;
        setVersionId(vid);
        setPreview(null);
        setInstalled(false);
        setDefinition(null);
        if (vid) loadDefinition(vid);
    };

    // --- Preview: ничего не записывает, показывает CREATE/UNCHANGED/CONFLICT ---
    const runPreview = async () => {
        if (!businessId || !selected || !versionId) return;
        setPreviewing(true);
        setPreview(null);
        try {
            const response = await previewTemplateInstallation(businessId, selected.id, Number(versionId));
            const data = response?.data !== undefined ? response.data : response;
            setPreview({
                actions: asArray(data?.actions),
                conflicts: asArray(data?.conflicts),
            });
        } catch (e) {
            console.error('PREVIEW ERROR:', e);
            const msg = typeof e?.response?.data === 'string' ? e.response.data : e?.response?.data?.error;
            addNotification(msg || 'Ошибка предпросмотра (нужна роль OWNER)', 'danger');
        } finally {
            setPreviewing(false);
        }
    };



    // --- Установка: при конфликтах бэк вернёт 409 и ничего не применит ---
    const doInstall = async () => {
        if (!businessId || !selected || !versionId) return;
        setInstalling(true);
        try {
            await installTemplate(businessId, selected.id, Number(versionId));
            setInstalled(true);
            addNotification('Шаблон установлен', 'success');
        } catch (e) {
            console.error('INSTALL ERROR:', e);
            const status = e?.response?.status;
            const msg = typeof e?.response?.data === 'string' ? e.response.data : e?.response?.data?.error;
            if (status === 409) addNotification(msg || 'Есть конфликты — установка не выполнена', 'danger');
            else if (status === 403) addNotification('Установка доступна только владельцу бизнеса', 'danger');
            else addNotification(msg || 'Ошибка установки шаблона', 'danger');
        } finally {
            setInstalling(false);
        }
    };

    // --- Материализация типов объектов (§6.2): установка создаёт artifact,
    // но не строки customer_object_types — создаём типы и поля вручную,
    // пропуская уже существующие (по code, чтобы не ловить 409) ---
    const materializeTypes = async () => {
        const typeDefs = definition?.customerObjectTypes || [];
        if (!typeDefs.length) return;
        setMaterializing(true);
        const log = [];
        try {
            const response = await getCustomerObjectTypes();
            const existing = asArray(response);
            for (const td of typeDefs) {
                const found = existing.find(tp => tp.code === td.code);
                if (found) {
                    log.push(`Тип «${td.name}» (${td.code}) уже существует — пропущен`);
                    continue;
                }
                const payload = {
                    code: td.code,
                    name: td.name,
                    sensitive: Boolean(td.sensitive),
                };
                if (td.nameTemplate) payload.nameTemplate = td.nameTemplate;
                const created = await createCustomerObjectType(payload);
                const createdData = created?.data !== undefined ? created.data : created;
                const typeId = Array.isArray(createdData) ? createdData[0]?.id : createdData?.id;
                if (!typeId) {
                    log.push(`Тип «${td.name}» (${td.code}) — не удалось получить id созданного типа`);
                    continue;
                }
                let fieldsDone = 0;
                for (const f of td.fields || []) {
                    await addCustomerObjectTypeField(typeId, {
                        key: f.key,
                        label: f.label,
                        fieldType: f.fieldType,
                        required: Boolean(f.required),
                        indexed: Boolean(f.indexed),
                        sensitive: Boolean(f.sensitive),
                        active: true,
                        options: Array.isArray(f.options) ? f.options : null,
                        defaultValue: f.defaultValue ?? null,
                        validation: f.validation || null,
                        displayOrder: Number(f.displayOrder) || 10,
                    });
                    fieldsDone++;
                }
                log.push(`Тип «${td.name}» (${td.code}) создан, полей: ${fieldsDone}`);
            }
            setMaterializeLog(log);
            addNotification('Типы объектов обработаны', 'success');
        } catch (e) {
            console.error('MATERIALIZE TYPES ERROR:', e);
            const msg = typeof e?.response?.data === 'string' ? e.response.data : e?.response?.data?.error;
            log.push(`Ошибка: ${msg || e?.message || 'неизвестная'}`);
            setMaterializeLog(log);
            addNotification('Ошибка при создании типов объектов', 'danger');
        } finally {
            setMaterializing(false);
        }
    };

    const closeModal = () => {
        setShowModal(false);
        setSelected(null);
        setDefinition(null);
        setPreview(null);
        setInstalled(false);
        setMaterializeLog(null);
    };

    // --- Сводка секций definition ---
    const definitionSections = definition
        ? Object.entries(SECTION_LABELS)
            .map(([key, label]) => ({ key, label, items: definition[key] || [] }))
            .filter(s => s.items.length > 0)
        : [];
    const hasTerminology = definition && Object.keys(definition.terminology || {}).length > 0;
    const hasFeatures = definition && Object.keys(definition.features || {}).length > 0;

    const conflicts = preview?.conflicts || [];
    const canInstall = Boolean(businessId && versionId) && preview && conflicts.length === 0 && !installed;

    return (
        <div className="container-fluid py-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <h1 className="h3 mb-0">Каталог отраслевых шаблонов</h1>
                {businesses.length > 1 && (
                    <Form.Group className="d-flex align-items-center gap-2">
                        <Form.Label className="mb-0 small text-muted">Бизнес:</Form.Label>
                        <Form.Select
                            size="sm"
                            value={businessId}
                            onChange={(e) => setBusinessId(e.target.value)}
                            style={{ minWidth: 220 }}
                        >
                            {businesses.map((b) => (
                                <option key={b.id} value={String(b.id)}>
                                    {b.name} (#{b.id})
                                </option>
                            ))}
                        </Form.Select>
                    </Form.Group>
                )}
            </div>

            {loadingBusinesses && (
                <div className="text-center my-5">
                    <Spinner animation="border" variant="primary" />
                    <p className="mt-2">Загрузка бизнесов...</p>
                </div>
            )}

            {!loadingBusinesses && businessesError !== null && (
                <Alert variant="info">
                    Не удалось получить список бизнесов (код {businessesError}). Каталог показан без
                    привязки к бизнесу: доступны только системные шаблоны, preview и установка
                    недоступны.
                </Alert>
            )}

            {!loadingBusinesses && !businessesError && businesses.length === 0 && (
                <Alert variant="secondary">
                    У вашей учётной записи нет бизнесов (legacy-контекст). Каталог доступен для
                    просмотра, но предпросмотр и установка требуют бизнес — обратитесь к владельцу.
                </Alert>
            )}

            {loadingTemplates ? (
                <div className="text-center my-5">
                    <Spinner animation="border" variant="primary" />
                    <p className="mt-2">Загрузка каталога...</p>
                </div>
            ) : templates.length === 0 ? (
                <Alert variant="light">В каталоге пока нет шаблонов.</Alert>
            ) : (
                <div className="row g-3">
                    {templates.map((t) => (
                        <div className="col-12 col-md-6 col-xl-4" key={t.id}>
                            <Card className="h-100 shadow-sm">
                                <Card.Body className="d-flex flex-column">
                                    <div className="d-flex align-items-start justify-content-between gap-2">
                                        <Card.Title className="h5 mb-1">{t.name}</Card.Title>
                                        <Badge bg={t.system_template || t.systemTemplate ? 'primary' : 'success'}>
                                            {t.system_template || t.systemTemplate ? 'Системный' : 'Собственный'}
                                        </Badge>
                                    </div>
                                    <Card.Subtitle className="mb-2 text-muted small">
                                        <code>{t.code}</code>
                                    </Card.Subtitle>
                                    <Card.Text className="small flex-grow-1">
                                        {t.description || '—'}
                                    </Card.Text>
                                    <Button variant="outline-primary" size="sm" onClick={() => openTemplate(t)}>
                                        Подробнее и установка
                                    </Button>
                                </Card.Body>
                            </Card>
                        </div>
                    ))}
                </div>
            )}


            <Modal show={showModal} onHide={closeModal} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>
                        {selected?.name}{' '}
                        <Badge bg={selected?.system_template || selected?.systemTemplate ? 'primary' : 'success'}>
                            {selected?.system_template || selected?.systemTemplate ? 'Системный' : 'Собственный'}
                        </Badge>
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {selected?.description && <p className="text-muted">{selected.description}</p>}

                    <Form.Group className="mb-3">
                        <Form.Label className="small mb-1">
                            ID версии шаблона {resolveVersionId(selected) ? '(определён автоматически)' : '(не найден в каталоге — введите вручную)'}
                        </Form.Label>
                        <Form.Control
                            size="sm"
                            type="number"
                            value={versionId}
                            onChange={changeVersionId}
                            placeholder="Например, 15"
                        />
                    </Form.Group>

                    {loadingDefinition && (
                        <div className="text-center my-3">
                            <Spinner animation="border" size="sm" variant="primary" />
                            <span className="ms-2 small">Загрузка состава версии...</span>
                        </div>
                    )}

                    {definition && (
                        <div className="mb-3">
                            <h6 className="mb-2">Состав версии</h6>
                            {definitionSections.length === 0 && !hasTerminology && !hasFeatures && (
                                <span className="text-muted small">Секций нет — пустая версия.</span>
                            )}
                            <div className="d-flex flex-wrap gap-2">
                                {definitionSections.map((s) => (
                                    <Badge key={s.key} bg="secondary" title={s.items.map(i => i.name).join(', ')}>
                                        {s.label}: {s.items.length}
                                    </Badge>
                                ))}
                                {hasTerminology && <Badge bg="secondary">Терминология</Badge>}
                                {hasFeatures && <Badge bg="secondary">Настройка модулей</Badge>}
                            </div>
                        </div>
                    )}


                    {preview && (
                        <div className="mb-3">
                            <h6 className="mb-2">Предпросмотр установки</h6>
                            {conflicts.length > 0 && (
                                <Alert variant="warning" className="small">
                                    <strong>Конфликты ({conflicts.length})</strong> — локальная конфигурация
                                    отличается от шаблона, установка заблокирована:
                                    <ul className="mb-0 mt-1">
                                        {conflicts.map((c, i) => (
                                            <li key={i}>
                                                {KIND_LABELS[c.kind] || c.kind}: <strong>{c.label || c.elementKey}</strong>
                                                {c.reason && <span className="d-block text-muted">{c.reason}</span>}
                                            </li>
                                        ))}
                                    </ul>
                                </Alert>
                            )}
                            {preview.actions.length > 0 && (
                                <Table size="sm" className="mb-0">
                                    <thead>
                                        <tr>
                                            <th style={{ width: 130 }}>Действие</th>
                                            <th>Элемент</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {preview.actions.map((a, i) => (
                                            <tr key={i}>
                                                <td>
                                                    {a.action === 'CREATE'
                                                        ? <Badge bg="success">+ Создание</Badge>
                                                        : <Badge bg="light" text="dark">= Без изменений</Badge>}
                                                </td>
                                                <td>
                                                    <span className="small">{KIND_LABELS[a.kind] || a.kind}:</span>{' '}
                                                    <strong className="small">{a.label || a.elementKey}</strong>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            )}
                        </div>
                    )}

                    {installed && (
                        <Alert variant="success">
                            Шаблон установлен — конфигурация скопирована в бизнес.
                            {(definition?.customerObjectTypes || []).length > 0 && (
                                <div className="mt-2">
                                    <hr className="my-2" />
                                    <p className="mb-2 small">
                                        Установка создаёт артефакты конфигурации, но не рабочие типы объектов.
                                        Можно создать их из шаблона (существующие по коду пропускаются):
                                    </p>
                                    <Button
                                        variant="outline-success"
                                        size="sm"
                                        onClick={materializeTypes}
                                        disabled={materializing}
                                    >
                                        {materializing ? <Spinner size="sm" animation="border" /> : 'Создать типы объектов'}
                                    </Button>
                                    {materializeLog && (
                                        <ul className="small mt-2 mb-0">
                                            {materializeLog.map((line, i) => (
                                                <li key={i}>{line}</li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </Alert>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={closeModal}>Закрыть</Button>
                    <Button
                        variant="outline-primary"
                        onClick={runPreview}
                        disabled={!businessId || !versionId || previewing || installed}
                    >
                        {previewing ? <Spinner size="sm" animation="border" /> : 'Предпросмотр'}
                    </Button>
                    <Button
                        variant="primary"
                        onClick={doInstall}
                        disabled={!canInstall || installing}
                    >
                        {installing ? <Spinner size="sm" animation="border" /> : 'Установить'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default IndustryTemplates;

