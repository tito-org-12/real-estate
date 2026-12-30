/* Only the parts of the Cloudinary SDK this server uses (photo clean-up in api/jobs/cleanup.ts).
   Uploads go from the browser straight to Cloudinary, signed by packages/api/src/routers/photos.ts. */
declare module "cloudinary" {
  export const v2: {
    config: (options: {
      cloud_name?: string;
      api_key?: string;
      api_secret?: string;
    }) => void;
    api: {
      resources: (options: {
        type: "upload";
        prefix?: string;
        max_results?: number;
        next_cursor?: string;
      }) => Promise<unknown>;
      delete_resources: (publicIds: string[]) => Promise<unknown>;
    };
  };
}
