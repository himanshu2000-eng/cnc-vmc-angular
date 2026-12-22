export interface ComponentCanDeactivate {
  canDeactivate: () => boolean | Promise<boolean>;
}
