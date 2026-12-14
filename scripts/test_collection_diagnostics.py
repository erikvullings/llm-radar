import unittest
import urllib.error
from unittest.mock import patch
from update_catalog import describe_error, fetch


class CollectionDiagnosticsTests(unittest.TestCase):
    def error(self, code):
        error = urllib.error.HTTPError('https://example.test/model', code, 'source error', {}, None)
        self.addCleanup(error.close)
        return error

    def test_http_statuses_have_actionable_reasons(self):
        for code, text in [(401,'not publicly accessible'),(403,'restricted'),(404,'moved'),(429,'rate limit'),(503,'server error')]:
            with self.subTest(code=code):
                result=describe_error(self.error(code))
                self.assertIn(str(code),result)
                self.assertIn(text,result)

    def test_permanent_client_failures_are_not_retried(self):
        with patch('urllib.request.urlopen',side_effect=self.error(404)) as request, patch('time.sleep') as sleep:
            with self.assertRaises(urllib.error.HTTPError):
                fetch('https://example.test/model')
            self.assertEqual(request.call_count,1)
            sleep.assert_not_called()

if __name__ == '__main__':
    unittest.main()
