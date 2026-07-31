interface Point {
    x: number;
    y: number;
    pressure?: number;
    time?: number;
}

// Допоміжна функція: шукає найкоротшу відстань від точки до прямої лінії
const perpendicularDistance = (pt: Point, lineStart: Point, lineEnd: Point): number => {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;
    
    // Якщо точки початку і кінця співпадають, просто рахуємо відстань до цієї точки
    if (dx === 0 && dy === 0) {
        return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
    }

    // Формула відстані від точки до прямої
    const numerator = Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
    const denominator = Math.hypot(dx, dy);
    
    return numerator / denominator;
};

// Головна рекурсивна функція
export const simplifyDouglasPeucker = (points: Point[], epsilon: number): Point[] => {
    // Якщо точок замало для спрощення, повертаємо як є
    if (points.length <= 2) return points;

    let maxDistance = 0;
    let index = 0;
    const end = points.length - 1;

    // Шукаємо точку з максимальним відхиленням
    for (let i = 1; i < end; i++) {
        const distance = perpendicularDistance(points[i], points[0], points[end]);
        if (distance > maxDistance) {
            maxDistance = distance;
            index = i;
        }
    }

    // Якщо максимальное відхилення більше за Epsilon, ділимо масив на дві частини
    if (maxDistance > epsilon) {
        // Рекурсивно спрощуємо ліву і праву частини
        const leftSide = simplifyDouglasPeucker(points.slice(0, index + 1), epsilon);
        const rightSide = simplifyDouglasPeucker(points.slice(index), epsilon);

        // Об'єднуємо результати (мінус одна точка на стику, щоб не дублювати)
        return leftSide.slice(0, leftSide.length - 1).concat(rightSide);
    } else {
        // Якщо всі відхилення менші за Epsilon, викидаємо все, крім початку і кінця
        return [points[0], points[end]];
    }
};
