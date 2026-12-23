import {useEffect, useLayoutEffect, useRef} from 'react';

interface EditorShortcuts {
    /** False while previewing, saving or using a tool that owns the canvas. Only Escape works then. */
    enabled: boolean;
    onEscape: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onCopy: () => void;
    onPaste: () => void;
    onDuplicate: () => void;
    onSelectAll: () => void;
    onGroup: () => void;
    onUngroup: () => void;
    onDelete: () => void;
    /** Direction in steps. `fine` moves by a single unit instead of a grid step. */
    onNudge: (x: number, y: number, fine: boolean) => void;
    onSpace: (held: boolean) => void;
}

const ARROWS: Record<string, [number, number]> = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
const TYPING = 'input:not([type=checkbox]),textarea,select,[contenteditable=true],[role=combobox],[role=slider],[role=listbox],[role=menu],[role=dialog]';

/** Typing in a field and working in an open dialog, menu or picker keep their own keys. */
function belongsElsewhere(target: EventTarget | null): boolean {
    return (target instanceof Element && !!target.closest(TYPING)) || !!document.querySelector('.MuiModal-root:not([aria-hidden=true])');
}

export function useEditorShortcuts(shortcuts: EditorShortcuts) {
    const latest = useRef(shortcuts);

    useLayoutEffect(() => {
        latest.current = shortcuts;
    });

    useEffect(() => {
        function keydown(event: KeyboardEvent) {
            const actions = latest.current;

            if (event.defaultPrevented || event.altKey || belongsElsewhere(event.target)) return;

            if (event.key === 'Escape') {
                actions.onEscape();

                return;
            }

            if (!actions.enabled) return;
            const run = (action: () => void) => {
                event.preventDefault();
                action();
            };

            if (event.ctrlKey || event.metaKey) {
                const key = event.key.toLowerCase();
                const commands: Record<string, () => void> = {
                    z: event.shiftKey ? actions.onRedo : actions.onUndo, y: actions.onRedo, v: actions.onPaste,
                    d: actions.onDuplicate, a: actions.onSelectAll, g: event.shiftKey ? actions.onUngroup : actions.onGroup,
                };

                // Text the user selected on the page is still copied by the browser.
                if (key === 'c' && !window.getSelection()?.toString()) run(actions.onCopy);
                else if (Object.hasOwn(commands, key)) run(commands[key]);

                return;
            }

            if (event.key === 'Delete' || event.key === 'Backspace') run(actions.onDelete);
            else if (Object.hasOwn(ARROWS, event.key)) run(() => actions.onNudge(...ARROWS[event.key], event.shiftKey));
            // A button reached with the keyboard is pressed with Space.
            else if (event.key === ' ' && !(event.target instanceof Element && event.target !== document.body && event.target.matches(':focus-visible'))) {
                run(() => {if (!event.repeat) actions.onSpace(true);});
            }
        }

        function release(event: KeyboardEvent) {
            if (event.key === ' ') latest.current.onSpace(false);
        }

        const releaseAll = () => latest.current.onSpace(false);

        window.addEventListener('keydown', keydown);
        window.addEventListener('keyup', release);
        window.addEventListener('blur', releaseAll);

        return () => {
            window.removeEventListener('keydown', keydown);
            window.removeEventListener('keyup', release);
            window.removeEventListener('blur', releaseAll);
        };
    }, []);
}
