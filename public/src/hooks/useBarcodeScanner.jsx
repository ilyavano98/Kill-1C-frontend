import { useEffect, useRef, useCallback } from 'react';

/**
 * Кастомный хук для перехвата ввода с пикера (сканера штрихкодов).
 *
 * Принцип работы сканера:
 *  - Сканер "печатает" символы с очень маленькими паузами (обычно < 30 мс).
 *  - Завершает ввод клавишей Enter (иногда Tab).
 *  - Работает как обычная клавиатура, поэтому мы слушаем keydown.
 *
 * Хук отличает скан от ручного набора по скорости ввода:
 *  - Если между двумя соседними символами пауза меньше `maxDelay` — это скан.
 *  - Если пауза больше — буфер сбрасывается, начинаем заново.
 *  - По завершении (Enter/Tab) или по таймауту буфер отдаётся в `onScan`.
 *
 * @param {Object}   options
 * @param {Function} options.onScan          - колбэк, вызывается с отсканированным кодом (string)
 * @param {number}  [options.minLength=3]    - минимальная длина кода (защита от случайных нажатий)
 * @param {number}  [options.maxDelay=80]    - макс. пауза между символами (мс), чтобы считать это сканом
 * @param {number}  [options.resetTimeout=300] - через сколько мс сбросить буфер после последнего символа
 * @param {boolean} [options.enabled=true]   - включён ли перехват
 * @param {React.RefObject} [options.targetRef=null] - если передан, слушаем только внутри этого элемента,
 *                                                     иначе — глобально на window
 *
 * @returns {{ reset: Function }} - метод для ручного сброса буфера
 */
export const useBarcodeScanner = ({
                                      onScan,
                                      minLength = 3,
                                      maxDelay = 80,
                                      resetTimeout = 300,
                                      enabled = true,
                                      targetRef = null,
                                  } = {}) => {
    const bufferRef = useRef('');            // накопленные символы
    const lastKeyTimeRef = useRef(0);        // время последнего нажатия
    const scanningRef = useRef(false);       // уверены ли мы, что это скан
    const resetTimerRef = useRef(null);      // таймер сброса буфера

    // Сброс буфера и отправка результата
    const flushBuffer = useCallback(() => {
        const code = bufferRef.current;
        bufferRef.current = '';
        scanningRef.current = false;

        if (resetTimerRef.current) {
            clearTimeout(resetTimerRef.current);
            resetTimerRef.current = null;
        }

        if (code.length >= minLength) {
            onScan?.(code);
        }
    }, [minLength, onScan]);

    // Ручной сброс (может понадобиться извне, например при закрытии модалки)
    const reset = useCallback(() => {
        bufferRef.current = '';
        scanningRef.current = false;
        if (resetTimerRef.current) {
            clearTimeout(resetTimerRef.current);
            resetTimerRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (!enabled) return;

        const handleKeyDown = (e) => {
            const now = Date.now();
            const delta = now - lastKeyTimeRef.current;
            lastKeyTimeRef.current = now;

            // 1. Завершение ввода — Enter или Tab
            if (e.key === 'Enter' || e.key === 'Tab') {
                if (bufferRef.current.length >= minLength) {
                    // Это был скан — блокируем дальнейшее распространение
                    e.preventDefault();
                    e.stopPropagation();
                    flushBuffer();
                } else {
                    // Просто Enter пользователя — сбрасываем буфер
                    bufferRef.current = '';
                    scanningRef.current = false;
                }
                return;
            }

            // 2. Игнорируем служебные клавиши, комбинации и модификаторы
            if (
                e.key.length !== 1 ||
                e.ctrlKey || e.altKey || e.metaKey ||
                e.key === 'Shift' || e.key === 'CapsLock'
            ) {
                return;
            }

            // 3. Если пауза слишком большая — начинаем новый буфер
            if (delta > resetTimeout) {
                bufferRef.current = '';
                scanningRef.current = false;
            }

            bufferRef.current += e.key;

            // 4. Определяем «режим сканирования»: минимум 2 символа подряд с малой задержкой
            if (bufferRef.current.length >= 2 && delta <= maxDelay) {
                scanningRef.current = true;
            }

            // 5. Если это точно скан — блокируем ввод в поля (чтобы цифры не попадали в input)
            if (scanningRef.current) {
                e.preventDefault();
                e.stopPropagation();
            }

            // 6. Обновляем таймер сброса буфера
            if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
            resetTimerRef.current = setTimeout(() => {
                // Если Enter так и не пришёл — считаем скан завершённым по таймауту
                flushBuffer();
            }, resetTimeout);
        };

        const element = targetRef?.current || window;
        element.addEventListener('keydown', handleKeyDown, true); // capture = true, чтобы перехватывать раньше других

        return () => {
            element.removeEventListener('keydown', handleKeyDown, true);
            if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        };
    }, [
        enabled,
        minLength,
        maxDelay,
        resetTimeout,
        flushBuffer,
        targetRef,
    ]);

    return { reset };
};