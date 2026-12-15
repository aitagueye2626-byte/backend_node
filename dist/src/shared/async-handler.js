export function asyncHandler(handler) {
    return (request, response, next) => {
        void Promise.resolve(handler(request, response, next)).catch(next);
    };
}
//# sourceMappingURL=async-handler.js.map