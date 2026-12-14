import XCTest
@testable import SecureAuthCore

final class DatabaseKeyStoreTests: XCTestCase {
    private let store = DatabaseKeyStore(service: "dev.skypass.tests.\(UUID().uuidString)")

    override func tearDown() {
        try? store.delete()
        super.tearDown()
    }

    func testCreatesA256BitKeyAndReturnsTheSameOneAfterwards() throws {
        let first = try store.getOrCreate()
        XCTAssertEqual(Data(base64Encoded: first)?.count, 32)
        XCTAssertEqual(try store.getOrCreate(), first)
    }

    func testDeletingTheKeyMakesTheNextOneDifferent() throws {
        let first = try store.getOrCreate()
        try store.delete()
        XCTAssertNotEqual(try store.getOrCreate(), first)
    }
}
