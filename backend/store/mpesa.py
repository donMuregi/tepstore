"""
M-Pesa client for TEP Store — routes through ESB Gateway.

STK Push and status queries go via ESB (which handles OAuth, load balancing,
and circuit breaking). The callback parser stays here because Safaricom
sends callbacks directly to Django.

Usage:
    from store.mpesa import initiate_stk_push, query_stk_status, parse_callback

    result = initiate_stk_push(phone_number='0712345678', amount=1500, order_id='abc-123')
    status = query_stk_status(checkout_request_id='ws_CO_...')
    data = parse_callback(request.body)
"""

import json
import logging
import os
from decimal import Decimal

import requests

logger = logging.getLogger(__name__)

ESB_URL = os.getenv('ESB_URL', 'http://localhost:9000')


def normalize_phone(phone_number):
    """
    Normalize a Kenyan phone number to 2547XXXXXXXX format.

    Accepts: 0712345678, +254712345678, 254712345678, 712345678
    """
    phone = phone_number.strip().replace(' ', '').replace('-', '')

    if phone.startswith('+'):
        phone = phone[1:]

    if phone.startswith('0'):
        phone = '254' + phone[1:]
    elif not phone.startswith('254'):
        phone = '254' + phone

    if len(phone) != 12 or not phone.isdigit():
        raise ValueError(f"Invalid phone number format: {phone_number}")

    return phone


def initiate_stk_push(phone_number, amount, order_id, description=None):
    """
    Initiate M-Pesa STK Push via ESB → Safaricom Daraja.

    ESB handles OAuth tokens, password generation, and circuit breaking.

    Args:
        phone_number: Customer's phone (any Kenyan format)
        amount: Amount in KES (integer)
        order_id: Unique order reference
        description: Transaction description

    Returns:
        dict: success, checkout_request_id, merchant_request_id, or error
    """
    try:
        phone = normalize_phone(phone_number)
    except ValueError as e:
        return {'success': False, 'error': str(e)}

    url = f"{ESB_URL}/api/v1/mpesa/stk-push"
    body = {
        "phone_number": phone,
        "amount": int(amount),
        "account_reference": str(order_id)[:12].upper(),
        "description": description or f"TEP Store Order {str(order_id)[:12].upper()}",
    }

    try:
        logger.info(f"Initiating STK Push via ESB for order {order_id}, phone {phone}, amount {amount}")

        response = requests.post(url, json=body, timeout=30)

        if response.status_code == 503:
            logger.error("ESB reports M-Pesa service unavailable (circuit open)")
            return {'success': False, 'error': 'M-Pesa service is temporarily unavailable.'}

        response.raise_for_status()
        data = response.json()

        response_code = data.get('ResponseCode', '')

        if str(response_code) == '0':
            logger.info(
                f"STK Push initiated via ESB for order {order_id}. "
                f"CheckoutRequestID: {data.get('CheckoutRequestID')}"
            )
            return {
                'success': True,
                'checkout_request_id': data.get('CheckoutRequestID'),
                'merchant_request_id': data.get('MerchantRequestID'),
                'response_description': data.get('ResponseDescription', ''),
            }
        else:
            error_msg = data.get('ResponseDescription', data.get('errorMessage', 'Unknown error'))
            logger.error(f"STK Push failed for order {order_id}: {error_msg}")
            return {'success': False, 'error': error_msg}

    except requests.exceptions.ConnectionError:
        logger.error(f"Cannot connect to ESB at {ESB_URL}")
        return {'success': False, 'error': 'Cannot reach ESB gateway. Is it running?'}
    except requests.exceptions.Timeout:
        return {'success': False, 'error': 'Request timed out. Please try again.'}
    except Exception as e:
        logger.error(f"STK Push exception for order {order_id}: {e}")
        return {'success': False, 'error': f'Payment service error: {str(e)}'}


def query_stk_status(checkout_request_id):
    """
    Query STK Push transaction status via ESB → Safaricom.

    Returns:
        dict: success, result_code, result_desc
    """
    url = f"{ESB_URL}/api/v1/mpesa/query"
    body = {
        "checkout_request_id": checkout_request_id,
    }

    try:
        response = requests.post(url, json=body, timeout=30)

        if response.status_code == 503:
            return {'success': False, 'result_code': '-1', 'result_desc': 'M-Pesa service unavailable.'}

        response.raise_for_status()
        data = response.json()

        result_code = data.get('ResultCode', '')
        return {
            'success': str(result_code) == '0',
            'result_code': str(result_code),
            'result_desc': data.get('ResultDesc', ''),
        }

    except requests.exceptions.ConnectionError:
        return {'success': False, 'result_code': '-1', 'result_desc': 'Cannot reach ESB gateway.'}
    except Exception as e:
        logger.error(f"STK Query failed for {checkout_request_id}: {e}")
        return {'success': False, 'result_code': '-1', 'result_desc': f'Query failed: {str(e)}'}


def parse_callback(body):
    """
    Parse M-Pesa STK Push callback from Safaricom.

    This is called directly by Django (Safaricom → Django callback URL).
    Not routed through ESB — Safaricom sends to us.

    Returns:
        dict: checkout_request_id, result_code, receipt_number, amount, phone, etc.
    """
    try:
        if isinstance(body, bytes):
            body = body.decode('utf-8')
        if isinstance(body, str):
            body = json.loads(body)

        stk_callback = body.get('Body', {}).get('stkCallback', {})

        result = {
            'checkout_request_id': stk_callback.get('CheckoutRequestID', ''),
            'merchant_request_id': stk_callback.get('MerchantRequestID', ''),
            'result_code': stk_callback.get('ResultCode', -1),
            'result_desc': stk_callback.get('ResultDesc', ''),
        }

        # If successful, extract metadata
        if result['result_code'] == 0:
            metadata = stk_callback.get('CallbackMetadata', {}).get('Item', [])
            for item in metadata:
                name = item.get('Name', '')
                value = item.get('Value', '')

                if name == 'Amount':
                    result['amount'] = Decimal(str(value))
                elif name == 'MpesaReceiptNumber':
                    result['receipt_number'] = str(value)
                elif name == 'TransactionDate':
                    result['transaction_date'] = str(value)
                elif name == 'PhoneNumber':
                    result['phone'] = str(value)

        logger.info(
            f"M-Pesa callback parsed: CheckoutRequestID={result['checkout_request_id']}, "
            f"ResultCode={result['result_code']}, ResultDesc={result['result_desc']}"
        )

        return result

    except Exception as e:
        logger.error(f"Failed to parse M-Pesa callback: {e}")
        return {
            'checkout_request_id': '',
            'merchant_request_id': '',
            'result_code': -1,
            'result_desc': f'Parse error: {str(e)}',
        }
