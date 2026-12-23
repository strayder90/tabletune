import type Konva from 'konva';

/** Reconcile the rendered nodes with the saved stack after selection changes mount handles. */
export function syncSceneOrder(group: Konva.Group, order: string[]) {
    const children = group.getChildren();
    const byId = new Map(children.map((child) => [child.id(), child]));
    const nodes = order.flatMap((key) => {
        const node = byId.get('canvas-' + key);

        return node ? [node] : [];
    });
    const actual = children.filter((child) => child.id().startsWith('canvas-'));

    if (nodes.every((node, index) => node === actual[index])) return;

    for (const node of nodes) node.moveToTop();

    for (const child of children) if (child.getClassName() === 'Transformer') child.moveToTop();
    group.getLayer()?.batchDraw();
}
