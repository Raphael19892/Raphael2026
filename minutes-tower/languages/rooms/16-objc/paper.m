/* Objects send messages: a Wall asks each Envelope what colour it is at a point. */
#import <objc/runtime.h>
#include <stdio.h>
#include <stdlib.h>

__attribute__((objc_root_class))
@interface Envelope { Class isa; int left, top; }
+ (id)atColumn:(int)x row:(int)y;
- (int)colourAtColumn:(int)x row:(int)y;
@end

@implementation Envelope
+ (id)atColumn:(int)x row:(int)y {
    Envelope *e = class_createInstance(self, 0);
    e->left = x;
    e->top = y;
    return e;
}
- (int)colourAtColumn:(int)x row:(int)y {
    int u = (x - left + 24) % 24, v = (y - top + 24) % 24;
    int w = 12, h = 8;
    if (u >= w) {                                   /* speed lines: it is on its way */
        int gap = 24 - u;                           /* tiles to the left edge */
        return (v == 1 && gap >= 2 && gap <= 5) || (v == 4 && gap >= 2 && gap <= 3) ? 2 : 0;
    }
    if (v >= h) return 0;
    int side = u < w / 2 ? u : w - 1 - u;           /* mirror the two halves */
    if ((v == 3 || v == 4) && side == 5) return 3;  /* the wax seal */
    if (v > 0 && side == v) return 2;               /* the folded flap */
    if (v == h - 1 || u == 0 || u == w - 1) return 2;
    return 1;
}
@end

int main(void) {
    id post[] = { [Envelope atColumn:5 row:2], [Envelope atColumn:17 row:14] };
    for (int y = 0; y < 24; y++) {
        for (int x = 0; x < 24; x++) {
            int c = 0;
            for (int i = 0; i < 2 && !c; i++)
                c = [post[i] colourAtColumn:x row:y];
            putchar('0' + c);
        }
        putchar('\n');
    }
    return 0;
}
