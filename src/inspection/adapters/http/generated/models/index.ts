/* tslint:disable */
/* eslint-disable */
/**
 * 
 * @export
 * @interface AnalyzeResponse
 */
export interface AnalyzeResponse {
    /**
     * 
     */
    tyreId: string;
    /**
     * 
     */
    position: TyrePosition;
    /**
     * 
     */
    vehicleId: string;
    /**
     * 
     */
    data: TyreAnalysisDto;
    /**
     * 
     */
    missing: Array<MissingField>;
}


/**
 * 
 * @export
 * @interface DotCodeDto
 */
export interface DotCodeDto {
    /**
     * 
     */
    week?: number | null;
    /**
     * 
     */
    year?: number | null;
}
/**
 * 
 * @export
 * @interface FindingDto
 */
export interface FindingDto {
    /**
     * 
     */
    kind: string;
    /**
     * 
     */
    text: string;
    /**
     * 
     */
    timestampSec: number;
    /**
     * 
     */
    severity?: string | null;
    /**
     * 
     */
    framePath?: string | null;
}
/**
 * 
 * @export
 * @interface HTTPValidationError
 */
export interface HTTPValidationError {
    /**
     * 
     */
    detail?: Array<ValidationError>;
}
/**
 * 
 * @export
 * @interface LocationInner
 */
export interface LocationInner {
}

/**
 * 
 * @export
 */
export const MissingField = {
    width: 'width',
    aspectRatio: 'aspectRatio',
    construction: 'construction',
    rimDiameter: 'rimDiameter',
} as const;
export type MissingField = typeof MissingField[keyof typeof MissingField];

/**
 * 
 * @export
 * @interface RegisterVehicleResponse
 */
export interface RegisterVehicleResponse {
    /**
     * 
     */
    id: string;
    /**
     * 
     */
    vehicle: { [key: string]: any; };
}
/**
 * 
 * @export
 * @interface ReportAcceptedResponse
 */
export interface ReportAcceptedResponse {
    /**
     * 
     */
    reportId: string;
    /**
     * 
     */
    status: string;
    /**
     * 
     */
    emailTo: string;
    /**
     * 
     */
    message: string;
    /**
     * 
     */
    generateReport: boolean;
}
/**
 * 
 * @export
 * @interface ReportStatusResponse
 */
export interface ReportStatusResponse {
    /**
     * 
     */
    reportId: string;
    /**
     * 
     */
    status: string;
    /**
     * 
     */
    vehicleId?: string | null;
    /**
     * 
     */
    kilometers?: number | null;
    /**
     * 
     */
    findings: Array<FindingDto>;
    /**
     * 
     */
    transcript: string;
    /**
     * 
     */
    emailTo?: string | null;
    /**
     * 
     */
    emailSent: boolean;
    /**
     * 
     */
    pdfReady: boolean;
    /**
     * 
     */
    videoUrl?: string | null;
    /**
     * 
     */
    videoUploaded: boolean;
    /**
     * True when POST .../reports/{reportId} can be called
     */
    canGenerateReport: boolean;
    /**
     * 
     */
    error?: string | null;
    /**
     * 
     */
    createdAt: string;
    /**
     * 
     */
    updatedAt: string;
    /**
     * 
     */
    extras?: { [key: string]: any; };
}
/**
 * 
 * @export
 * @interface TreadDepthDto
 */
export interface TreadDepthDto {
    /**
     * 
     */
    inner?: number | null;
    /**
     * 
     */
    center?: number | null;
    /**
     * 
     */
    outer?: number | null;
}
/**
 * 
 * @export
 * @interface TyreAnalysisDto
 */
export interface TyreAnalysisDto {
    /**
     * 
     */
    brand?: string | null;
    /**
     * 
     */
    model?: string | null;
    /**
     * 
     */
    width?: number | null;
    /**
     * 
     */
    aspectRatio?: number | null;
    /**
     * 
     */
    construction?: string | null;
    /**
     * 
     */
    rimDiameter?: number | null;
    /**
     * 
     */
    loadIndex?: number | null;
    /**
     * 
     */
    speedIndex?: string | null;
    /**
     * 
     */
    dot?: DotCodeDto | null;
    /**
     * 
     */
    treadDepth?: TreadDepthDto;
    /**
     * 
     */
    recommendations?: Array<string>;
}

/**
 * 
 * @export
 */
export const TyrePosition = {
    FRONT_LEFT: 'FRONT_LEFT',
    FRONT_RIGHT: 'FRONT_RIGHT',
    REAR_LEFT: 'REAR_LEFT',
    REAR_RIGHT: 'REAR_RIGHT',
    SPARE: 'SPARE',
} as const;
export type TyrePosition = typeof TyrePosition[keyof typeof TyrePosition];

/**
 * 
 * @export
 * @interface TyreRecordResponse
 */
export interface TyreRecordResponse {
    /**
     * 
     */
    tyreId: string;
    /**
     * 
     */
    position: TyrePosition;
    /**
     * 
     */
    vehicleId: string;
    /**
     * 
     */
    data: TyreAnalysisDto;
    /**
     * 
     */
    missing: Array<MissingField>;
    /**
     * 
     */
    createdAt: string;
    /**
     * 
     */
    updatedAt: string;
}


/**
 * 
 * @export
 * @interface ValidationError
 */
export interface ValidationError {
    /**
     * 
     */
    loc: Array<LocationInner>;
    /**
     * 
     */
    msg: string;
    /**
     * 
     */
    type: string;
    /**
     * 
     */
    input?: any | null;
    /**
     * 
     */
    ctx?: object;
}
/**
 * 
 * @export
 * @interface VehicleRecordResponse
 */
export interface VehicleRecordResponse {
    /**
     * 
     */
    id: string;
    /**
     * 
     */
    vehicle: { [key: string]: any; };
    /**
     * 
     */
    createdAt: string;
}
