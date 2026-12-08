type Untrack = <T>(run: () => T) => T;
export declare let isTracking: () => boolean;
export declare function installUntrack(run: Untrack, hasAmbientTracking?: () => boolean): void;
export declare function untrack<T>(run: () => T): T;
export {};
